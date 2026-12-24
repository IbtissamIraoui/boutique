# Chapitre — Intégration et livraison continues (CI/CD)

*Rédigé par Ibtissam — Product Owner et responsable CI/CD (US02, US03, US13, US14, US16).*

## 1. Objectifs

Ce chapitre décrit la chaîne qui transforme chaque modification du code de **Maison Atlas** (boutique en ligne Next.js / TypeScript / PostgreSQL) en image Docker vérifiée et publiée sur AWS, prête à être déployée.

Les objectifs fixés au démarrage étaient les suivants :

- **vérifier automatiquement** chaque push : analyse statique, typage et tests ;
- **construire une image Docker unique**, identifiée par le numéro de build et le commit ;
- **contrôler que l'image démarre** avant de la publier (test de fumée) ;
- **publier l'image dans Amazon ECR** uniquement depuis la branche `main` ;
- **ne jamais exposer de secret** dans le dépôt Git.

## 2. Rôle de Product Owner : le backlog (US02)

En tant que Product Owner, j'ai rédigé le backlog produit (`docs/backlog.md`). Il regroupe les vingt user stories du projet. Chacune est rédigée au format *« En tant que … je veux … afin de … »* et précise :

- un **responsable** parmi les quatre membres ;
- une **estimation en points** (1, 2, 3 ou 5), 58 points au total ;
- une **priorité** : haute pour tout ce qui conditionne la chaîne CI/CD ;
- des **critères d'acceptation vérifiables**, qui servent de « définition du terminé ».

Pour que les quatre membres avancent en parallèle, le backlog fixe aussi des **conventions partagées** : port de l'application (`3000`), emplacement du `Dockerfile`, endpoints de santé et de métriques, nom du dépôt ECR, région AWS et identifiants des credentials Jenkins. Chacun développe avec ces valeurs provisoires, qui sont confirmées lors de l'intégration.

## 3. Sonde de santé de l'application (US03)

Le pipeline, Docker, Kubernetes et la supervision ont besoin de savoir si l'application fonctionne. La route `GET /api/health` répond à ce besoin :

| Requête | Vérifie | Réponse |
|---|---|---|
| `/api/health` | le processus et la base PostgreSQL (`SELECT 1`) | `200` si tout répond, `503` si la base est indisponible |
| `/api/health?probe=live` | le processus seul (*liveness*) | `200` |

La réponse JSON contient le nom du service, sa version (`APP_VERSION`, renseignée par le pipeline avec le tag de l'image), la durée de fonctionnement et l'horodatage. Trois tests automatisés couvrent ces cas dans `tests/api.test.ts`. La base y est simulée, ce qui évite de démarrer PostgreSQL dans la CI.

## 4. Installation de Jenkins (US13)

### 4.1 Choix techniques

Jenkins est lancé dans un **conteneur Docker** décrit dans le dossier `jenkins/` du dépôt. L'installation est ainsi reproductible sur n'importe quel poste ou sur une instance EC2, avec une seule commande :

```bash
cd jenkins
docker compose up -d --build
```

L'image `jenkins/Dockerfile` part de l'image officielle **Jenkins LTS (JDK 21)** et lui ajoute les outils du pipeline :

| Outil | Rôle |
|---|---|
| Node.js 20 | installation des dépendances, lint, typecheck, tests |
| Docker CLI + Buildx | construction et test de l'image de l'application |
| AWS CLI v2 | authentification auprès d'ECR et push |

Les plugins sont préinstallés à partir de `jenkins/plugins.txt` : Pipeline, Git, GitHub, AWS Credentials, Docker Pipeline, JUnit, SonarQube Scanner, Timestamper et Blue Ocean.

### 4.2 Accès au démon Docker

Le conteneur Jenkins ne contient pas de démon Docker. Il utilise celui de la machine hôte, grâce au montage du socket `/var/run/docker.sock`. Cette approche, dite *Docker-outside-of-Docker*, est plus simple et plus légère que *Docker-in-Docker*. Elle oblige en revanche à exécuter le conteneur en `root`. C'est acceptable pour un serveur dédié à la CI, mais il faut le savoir.

Les données de Jenkins (jobs, historique, credentials) sont stockées dans le volume `jenkins_home` : elles survivent à un redémarrage ou à une mise à jour de l'image.

### 4.3 Difficulté rencontrée : port déjà utilisé

Sur le poste de développement, le port `8080` était déjà occupé par un autre programme. Plutôt que de figer un autre port, le port publié est devenu **configurable** par la variable `JENKINS_PORT` (8080 par défaut) :

```powershell
$env:JENKINS_PORT='8090'; docker compose up -d
```

## 5. Le pipeline déclaratif (US14)

Le pipeline est décrit dans le fichier `Jenkinsfile` à la racine du dépôt (*Pipeline as Code*). Il est donc versionné, relu en pull request et identique pour toute l'équipe.

### 5.1 Enchaînement des étapes

```mermaid
flowchart LR
  A[Push GitHub] -->|webhook| B[Checkout]
  B --> C[Install<br/>npm ci + prisma generate]
  C --> D1[Lint]
  C --> D2[Typecheck]
  D1 --> E[Tests + couverture]
  D2 --> E
  E --> F[Build image Docker]
  F --> G[Test de fumée<br/>/api/health]
  G -->|branche main| H[Push ECR]
  H --> I[Déploiement EC2<br/>US17]
```

| Étape | Ce qu'elle fait | Condition |
|---|---|---|
| **Checkout** | récupère le code et calcule le tag `<numéro de build>-<commit court>` | toujours |
| **Install** | `npm ci` (versions exactes du `package-lock.json`) et `prisma generate` | toujours |
| **Qualité** | `npm run lint` et `npm run typecheck`, **en parallèle** | toujours |
| **Tests** | `npm run test:coverage` ; le rapport JUnit est publié dans Jenkins, `lcov.info` est archivé pour SonarQube | toujours |
| **Build image Docker** | `docker build`, avec la version et le commit en métadonnées | `Dockerfile` présent |
| **Test de fumée** | démarre l'image et attend une réponse `200` de `/api/health?probe=live` (30 s maximum) | `Dockerfile` présent |
| **Push ECR** | publie l'image (voir section 6) | branche `main` ou paramètre `FORCE_PUSH` |

Toute étape en échec arrête le pipeline : une image n'est jamais publiée si les tests ou le test de fumée échouent.

### 5.2 Choix de conception

- **Paramètres centralisés.** Région, dépôt ECR, port et identifiant des credentials sont regroupés dans le bloc `environment`. Les valeurs provisoires convenues avec l'équipe se remplacent donc à un seul endroit lors de l'intégration.
- **Travail en parallèle sans blocage.** Tant que le `Dockerfile` (US06, Ikrame) n'est pas fusionné, les étapes Docker et ECR sont **ignorées proprement** au lieu de faire échouer le build. La partie CI (lint, tests) est ainsi utilisable dès le premier jour.
- **Test de fumée portable.** La requête de santé est lancée *dans* le conteneur, avec Node.js. Elle ne dépend ni du réseau de l'hôte (Jenkins tourne lui-même dans un conteneur) ni de la présence de `curl` dans l'image finale.
- **Robustesse.** Le pipeline a un délai maximal de 30 minutes, empêche deux builds simultanés et ne garde que les 20 derniers builds. L'image locale est supprimée à la fin de chaque build.
- **Déclenchement automatique.** Le déclencheur `githubPush()` lance le pipeline à chaque push, une fois le webhook GitHub configuré (US15, Safaa).
- **Point d'accroche qualité.** Un emplacement est prévu après les tests pour l'analyse SonarQube et sa *Quality Gate* (US12, Douaa).

## 6. Publication de l'image dans Amazon ECR (US16)

Une image validée sur `main` est publiée dans le registre privé **Amazon ECR** créé par Terraform (US10, Safaa) :

1. les clés AWS sont injectées depuis le credential Jenkins `aws-ecr`, de type *AWS Credentials* ;
2. l'identifiant du compte est lu avec `aws sts get-caller-identity`, ce qui évite un secret de plus ;
3. le pipeline se connecte avec `aws ecr get-login-password | docker login --password-stdin` : le mot de passe ne passe jamais en argument de commande ;
4. l'image reçoit **deux tags** :
   - `<build>-<commit>` : immuable et traçable, il permet de revenir à une version précise ;
   - `latest` : la version que l'instance EC2 tire au déploiement (US17) ;
5. le nom complet de l'image publiée est archivé dans l'artefact `ecr-image.txt` du build.

Droits IAM minimaux demandés pour l'utilisateur Jenkins : `ecr:GetAuthorizationToken`, `ecr:BatchCheckLayerAvailability`, `ecr:InitiateLayerUpload`, `ecr:UploadLayerPart`, `ecr:CompleteLayerUpload`, `ecr:PutImage`, `ecr:BatchGetImage` et `sts:GetCallerIdentity`.

## 7. Sécurité des secrets

- Aucun mot de passe, clé AWS ni jeton n'est écrit dans le dépôt. Le `.gitignore` exclut tous les fichiers `.env`.
- Les secrets sont stockés dans le **gestionnaire de credentials de Jenkins**, chiffré, et injectés uniquement pendant l'étape qui en a besoin (`withCredentials`). Jenkins les masque dans les journaux.
- Le test de fumée utilise des valeurs factices (`AUTH_SECRET`, `DATABASE_URL`) : la sonde *liveness* ne touche pas à la base.

## 8. Intégration avec le travail de l'équipe

| Dépendance | Ce que la CI/CD attend | Membre |
|---|---|---|
| Dockerfile (US06) | `./Dockerfile`, application sur le port 3000 | Ikrame |
| ECR + IAM (US10) | dépôt `boutique` en `eu-west-3`, utilisateur IAM avec droits de push | Safaa |
| Webhook (US15) | URL `http://<jenkins>/github-webhook/` | Safaa |
| SonarQube (US12) | serveur SonarQube déclaré dans Jenkins | Douaa |
| Déploiement EC2 (US17) | consomme `boutique:latest` publié par le pipeline | Safaa |

## 9. Résultats

### 9.1 Premières exécutions dans Jenkins

Le job `boutique` (type *Pipeline*, script lu dans le dépôt, branche `feature/cicd-jenkins`) a été exécuté deux fois.

| Build | Résultat | Durée | Ce qui s'est passé |
|---|---|---|---|
| n°1 | ❌ échec | 2 min 07 | Checkout, Install, Lint et Typecheck passent. L'étape **Tests** échoue : `vitest run --coverage` signale une dépendance manquante, `@vitest/coverage-v8`. Les étapes suivantes sont annulées. |
| n°2 | ✅ succès | 1 min 22 | Après l'ajout de `@vitest/coverage-v8` (version 3.2.7, alignée sur vitest), toutes les étapes de qualité passent. |

Le build n°1 illustre l'intérêt de la CI : en local, seule la commande `npm test` (sans couverture) avait été lancée, et le problème n'apparaissait pas. Le pipeline, qui part d'une installation propre (`npm ci`) et exécute exactement la même commande à chaque fois, l'a détecté dès la première exécution. La correction a été poussée, puis validée par le build n°2.

Détail du build n°2 :

| Étape | Résultat |
|---|---|
| Install (`npm ci`, `prisma generate`) | ✅ 49 s |
| Lint | ✅ 0 erreur, 2 avertissements |
| Typecheck | ✅ |
| Tests | ✅ **55 tests sur 55** (8 fichiers), rapport JUnit publié dans Jenkins |
| Couverture de code (`lib/`, `app/api/`) | **81,5 %** des lignes, 84,1 % des branches ; `lcov.info` archivé pour SonarQube |
| Build image, test de fumée, push ECR | ignorés par leur condition `when` : pas encore de Dockerfile, branche différente de `main` |

### 9.2 Bilan par user story

| Élément | État |
|---|---|
| Backlog (US02) | rédigé et versionné |
| API Health (US03) | en place, 3 tests qui passent |
| Installation Jenkins (US13) | ✅ Jenkins installé, débloqué, plugins installés, accès à Docker vérifié |
| Jenkinsfile (US14) | ✅ exécuté dans Jenkins : build n°2 vert |
| Étapes Docker et test de fumée (US14) | prêtes, en attente du Dockerfile (US06) |
| Push ECR (US16) | prêt, en attente du dépôt ECR et des droits IAM (US10) |

*Captures d'écran à insérer : vue des étapes (Stage View) des builds n°1 et n°2, rapport de tests JUnit ; après l'intégration, image publiée dans la console ECR.*

## 10. Perspectives

- Pipeline **multibranche** : construire et tester chaque branche et chaque pull request, avec un statut affiché dans GitHub.
- **Analyse de vulnérabilités** de l'image (Trivy) avant le push.
- Déclenchement automatique du **déploiement EC2** à la fin du pipeline (étape SSH ou AWS Systems Manager).
- Agents Jenkins éphémères dans des conteneurs, pour isoler les builds du contrôleur.
