# Fichiers clés — code source du pipeline et de l'infrastructure

Tous les fichiers sont dans le dépôt https://github.com/IbtissamIraoui/boutique (branche `main`).
Ce document indique où se trouve chaque élément et ce qu'il contient.

**Code complet du pipeline, expliqué partie par partie : [`code-source-pipeline.pdf`](code-source-pipeline.pdf).**

## 1. Vue d'ensemble

| Fichier | Format | Lignes | Rôle | US | Auteur |
|---|---|---|---|---|---|
| `Jenkinsfile` | Groovy (pipeline déclaratif) | 234 | pipeline CI/CD complet | US14, US16, US17 | Ibtissam, Douaa, Safaa |
| `jenkins/Dockerfile` | Dockerfile | 30 | image Jenkins avec Node.js 22, Docker CLI, AWS CLI | US13 | Ibtissam |
| `jenkins/docker-compose.yml` | YAML | 22 | lancement de Jenkins | US13 | Ibtissam |
| `jenkins/plugins.txt` | texte | — | plugins préinstallés | US13 | Ibtissam |
| `Dockerfile` | Dockerfile | 67 | image de production de la boutique | US06 | Ikrame |
| `docker-compose.yml` | YAML | 93 | environnement local complet | US07, US18, US19 | Ikrame |
| `k8s/*.yaml` | YAML (Kubernetes + Kustomize) | ~190 | déploiement Kubernetes | US08 | Ikrame |
| `monitoring/prometheus/*.yml` | YAML | ~110 | collecte, alertes, tests des alertes | US18, US20 | Ikrame |
| `monitoring/grafana/` | YAML + JSON | ~820 | source de données et tableau de bord | US19 | Ikrame |
| `infra/bootstrap/*.tf` | HCL (Terraform) | ~125 | bucket S3 de l'état | US11 | Safaa |
| `infra/aws/**/*.tf` | HCL (Terraform) | ~430 | VPC, EC2, ECR, IAM, budget | US09, US10 | Safaa |
| `deploy/docker-compose.yml` | YAML | 37 | production sur l'EC2 | US17 | Safaa |
| `deploy/deploy.sh` | Bash | 57 | déploiement, santé, retour arrière | US17 | Safaa |
| `sonar-project.properties` | propriétés | 30 | configuration SonarQube | US12 | Douaa |
| `app/api/health/route.ts` | TypeScript | — | sonde de santé | US03 | Ibtissam |
| `app/api/metrics/route.ts`, `lib/server/metrics.ts` | TypeScript | — | métriques Prometheus | US05 | Douaa |

> Le pipeline Jenkins s'écrit dans un **Jenkinsfile** (Groovy), et non en YAML : c'est le format natif de Jenkins.
> Les fichiers YAML du projet sont la configuration Docker Compose, Kubernetes et Prometheus.

## 2. `Jenkinsfile` — le pipeline

Structure (extrait) :

```groovy
pipeline {
  agent any
  options { timestamps(); timeout(time: 45, unit: 'MINUTES'); disableConcurrentBuilds() }
  triggers { githubPush() }                       // webhook GitHub (US15)
  parameters { booleanParam(name: 'FORCE_PUSH', defaultValue: false) }
  environment { AWS_REGION = 'eu-west-3'; ECR_REPOSITORY = 'boutique'; AWS_CREDENTIALS_ID = 'aws-ecr' }

  stages {
    stage('Checkout')           { /* tag <build>-<commit>, présence du Dockerfile */ }
    stage('Install')            { /* npm ci, prisma generate */ }
    stage('Qualité')            { parallel { stage('Lint') {}; stage('Typecheck') {} } }
    stage('Tests')              { /* npm run test:coverage, rapport JUnit, lcov archivé */ }
    stage('SonarQube')          { when { environment name: 'SONARQUBE_ENABLED', value: 'true' } }
    stage('Quality Gate')       { /* waitForQualityGate abortPipeline: true */ }
    stage('Build image Docker') { when { environment name: 'HAS_DOCKERFILE', value: 'true' } }
    stage('Test de fumée')      { /* docker run puis /api/health?probe=live */ }
    stage('Push ECR')           { /* main ou FORCE_PUSH ; tags <build>-<commit> et latest */ }
    stage('Déploiement EC2')    { /* SSH « ec2-ssh », deploy/deploy.sh */ }
  }
  post { always { /* suppression de l'image locale */ } }
}
```

Points de conception :
- **Aucun secret** : les clés AWS et SSH sont lues dans les credentials Jenkins avec `withCredentials`.
- **Étapes conditionnelles** (`when`) : le pipeline reste vert tant qu'une partie de l'équipe n'a pas livré.
- **Connexion à ECR** par `aws ecr get-login-password | docker login --password-stdin` : le mot de passe ne passe jamais en argument.
- **Test de fumée dans le conteneur** : il ne dépend ni du réseau de l'hôte ni de `curl` dans l'image.

## 3. `Dockerfile` — l'image de production

Quatre étapes : `deps` (dépendances exactes de `package-lock.json`), `tools` (Prisma et tsx seulement), `build` (Next.js en mode
*standalone*), `runner` (image finale). L'image tourne en utilisateur `node`, expose le port 3000 et contient un `HEALTHCHECK` sur
`/api/health?probe=live`. Le `.dockerignore` exclut les fichiers `.env`, les clés et le code inutile.

## 4. YAML — Docker Compose, Kubernetes, Prometheus

| Fichier | Contenu |
|---|---|
| `docker-compose.yml` | services `db` (PostgreSQL 16), `migrate` (migrations et catalogue), `app`, `prometheus`, `grafana` ; ports sur `127.0.0.1` uniquement |
| `deploy/docker-compose.yml` | production : `db` + `app` (image ECR), port 80, secrets lus dans `.env` sur le serveur |
| `k8s/app.yaml` | Deployment de 2 pods (mise à jour sans coupure), Service, sondes *startup*, *liveness* et *readiness*, conteneurs sans privilèges |
| `k8s/postgres.yaml` | StatefulSet PostgreSQL avec volume persistant |
| `k8s/kustomization.yaml` | ConfigMap et Secret générés (le Secret depuis `k8s/.env`, hors de Git) |
| `monitoring/prometheus/prometheus.yml` | collecte de `/api/metrics` toutes les 15 s |
| `monitoring/prometheus/alerts.yml` | 3 alertes : boutique inaccessible, taux d'erreurs > 5 %, latence p95 > 1 s |
| `monitoring/prometheus/alerts.test.yml` | tests automatiques des alertes (`promtool test rules`) |

## 5. Terraform — l'infrastructure

| Fichier | Contenu |
|---|---|
| `infra/bootstrap/main.tf` | bucket S3 de l'état : versionné, chiffré, privé, HTTPS seulement, `prevent_destroy` |
| `infra/aws/versions.tf` | fournisseur AWS 6.x, backend S3 avec verrou natif |
| `infra/aws/main.tf` | assemble les modules `network`, `ecr`, `iam`, `ec2` et l'alerte de budget |
| `infra/aws/modules/iam/main.tf` | utilisateur Jenkins limité au push dans `boutique`, rôle EC2 en lecture seule sur ECR |
| `infra/aws/modules/ec2/main.tf` | Amazon Linux 2023, pare-feu (HTTP public, SSH restreint), IMDSv2, disque chiffré, Elastic IP |
| `infra/aws/modules/ec2/user_data.sh` | installation de Docker et Compose, 2 Go de swap |

## 6. Vérifications effectuées

| Vérification | Résultat |
|---|---|
| Build Jenkins | n° 11 vert de bout en bout : lint, typecheck, 106 tests, SonarQube, Quality Gate, image, push ECR et déploiement EC2 |
| Construction de l'image Docker | réussie, test de fumée en 1 s, healthcheck `healthy` |
| `docker compose` complet | migrations appliquées, 19 produits, santé avec la base en 200 |
| `promtool check config` et `promtool test rules` | réussis |
| Grafana | source Prometheus en ligne, tableau de bord alimenté |
| Alerte `BoutiqueInaccessible` | déclenchée 87 s après l'arrêt de l'application |
| Kubernetes | 3 pods prêts sur le cluster de Docker Desktop, aucun redémarrage |
| `docker compose config` (production) | valide |
| Recherche de secrets dans Git | aucun |
