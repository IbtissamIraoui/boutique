# Architecture — Maison Atlas

Équipe : Ibtissam (Product Owner, CI/CD), Douaa (Scrum Master, qualité), Safaa (infrastructure AWS), Ikrame (conteneurs, supervision).

## 1. Vue d'ensemble

![Boucle DevOps de Maison Atlas](boucle-devops.png)

*La boucle DevOps du projet : les outils utilisés à chaque phase (source : `boucle-devops.svg`).*

Un développeur pousse son code sur GitHub. Sans aucune action manuelle, l'application est testée, emballée dans une image Docker,
publiée dans Amazon ECR, déployée sur un serveur EC2, puis surveillée par Prometheus et Grafana.

```mermaid
flowchart LR
  dev([Développeur]) -->|git push / PR| gh[GitHub<br/>dépôt boutique]
  gh -->|webhook US15| jk

  subgraph CI["Jenkins (US13, US14)"]
    jk[Checkout] --> inst[Install<br/>npm ci, Prisma]
    inst --> q[Lint + Typecheck]
    q --> t[Tests Vitest<br/>JUnit + couverture]
    t --> sq[SonarQube<br/>Quality Gate US12]
    sq --> img[Build image<br/>Dockerfile US06]
    img --> sm[Test de fumée<br/>/api/health]
    sm --> push[Push ECR US16]
    push --> dep[Déploiement EC2 US17]
  end

  subgraph AWS["AWS eu-west-3 (Terraform US09-US11)"]
    ecr[(ECR<br/>boutique)]
    s3[(S3<br/>état Terraform)]
    subgraph EC2["EC2 t3.micro + Elastic IP"]
      app[Conteneur app<br/>Next.js :80→3000]
      db[(PostgreSQL 16)]
      app --> db
    end
  end

  push -->|docker push| ecr
  dep -->|SSH + deploy.sh| EC2
  ecr -->|pull, rôle IAM| app
  user([Client]) -->|HTTP| app

  subgraph MON["Supervision (US18-US20)"]
    prom[Prometheus<br/>+ 3 alertes] --> graf[Grafana<br/>tableau de bord]
  end
  prom -->|/api/metrics toutes les 15 s| app
```

## 2. Les composants

| Couche | Outil | Rôle | Fichiers clés | Responsable |
|---|---|---|---|---|
| Application | Next.js 15, TypeScript, Prisma, PostgreSQL | Boutique en ligne, comptes clients, commandes, cabine d'essayage 3D | `app/`, `lib/`, `prisma/` | Équipe |
| Sondes | API Next.js | `/api/health` (santé), `/api/metrics` (Prometheus) | `app/api/health/route.ts`, `app/api/metrics/route.ts` | Ibtissam, Douaa |
| Versionnage | Git, GitHub | Une branche par membre, fusion par pull request | `CONTRIBUTING.md`, `.gitattributes` | Douaa |
| Tests | Vitest | 106 tests, rapport JUnit, couverture LCOV | `tests/`, `vitest.config.ts` | Douaa |
| Qualité | SonarQube | Analyse statique, Quality Gate bloquante | `sonar-project.properties`, `sonar/` | Douaa |
| Intégration continue | Jenkins (Docker) | Pipeline déclaratif déclenché à chaque push | `Jenkinsfile`, `jenkins/` | Ibtissam |
| Conteneur | Docker | Image de production multi-étapes, non-root, avec `HEALTHCHECK` | `Dockerfile`, `.dockerignore` | Ikrame |
| Local | Docker Compose | App + base + Prometheus + Grafana en une commande | `docker-compose.yml` | Ikrame |
| Orchestration | Kubernetes | 2 pods, mise à jour sans coupure, sondes, Secret | `k8s/` | Ikrame |
| Infrastructure | Terraform | VPC, EC2, ECR, IAM, budget ; état partagé dans S3 | `infra/` | Safaa |
| Déploiement | SSH + Docker Compose | Migrations, santé, retour arrière automatique | `deploy/` | Safaa |
| Supervision | Prometheus, Grafana | Métriques, tableau de bord, 3 alertes testées | `monitoring/` | Ikrame |

## 3. Le parcours d'une modification

1. Le développeur ouvre une pull request ; après relecture, elle est fusionnée dans `main`.
2. GitHub envoie un webhook à Jenkins (`/github-webhook/`).
3. Jenkins installe les dépendances (`npm ci`), lance le lint et le typecheck en parallèle, puis les tests avec couverture.
4. SonarQube analyse le code ; si la Quality Gate échoue, le pipeline s'arrête.
5. Jenkins construit l'image Docker, la démarre et vérifie que `/api/health?probe=live` répond `200` (test de fumée).
6. Sur `main` uniquement, l'image est poussée dans ECR avec deux tags : `<build>-<commit>` et `latest`.
7. Jenkins se connecte à l'EC2 en SSH et lance `deploy.sh` : connexion à ECR par le rôle IAM du serveur, migrations Prisma,
   démarrage de la nouvelle version, vérification de `/api/health`. En cas d'échec, l'ancienne version revient.
8. Prometheus lit `/api/metrics` toutes les 15 s ; Grafana affiche les requêtes, la latence, la mémoire et les commandes ;
   une alerte se déclenche si la boutique ne répond plus pendant 1 minute.

**Règle de sécurité commune** : une étape en échec arrête tout. Aucune image n'est publiée ni déployée sans tests verts.

## 4. Sécurité

| Risque | Mesure |
|---|---|
| Secrets dans Git | Aucun : `.env`, `*.tfvars`, `*.tfstate`, `backend.hcl` et `k8s/.env` sont ignorés ; seuls des fichiers `.example` sont versionnés |
| Identifiants AWS | Stockés dans le gestionnaire de credentials de Jenkins (`aws-ecr`), masqués dans les journaux |
| Droits AWS | IAM au strict minimum : Jenkins ne peut que pousser dans `boutique`, l'EC2 ne peut que télécharger |
| Serveur | SSH limité à une adresse IP (`/32`), IMDSv2 obligatoire, disque chiffré |
| État Terraform | Bucket S3 chiffré, versionné, privé, HTTPS seulement, protégé contre la suppression |
| Conteneur | Utilisateur `node` (jamais `root`) ; en Kubernetes, aucun privilège et aucune capacité Linux |
| Mots de passe | Hachés avec bcrypt ; session JWT dans un cookie `HttpOnly` |

## 5. Conventions partagées

| Élément | Valeur |
|---|---|
| Port de l'application | `3000` (exposé en `80` sur l'EC2) |
| Sonde de santé | `/api/health` (avec la base), `/api/health?probe=live` (sans la base) |
| Métriques | `/api/metrics` |
| Dépôt ECR | `boutique`, région `eu-west-3` (Paris) |
| Credentials Jenkins | `aws-ecr`, `ec2-ssh`, `sonar-token` ; variable `EC2_HOST` |

## 6. Limites connues

- Le site est servi en HTTP simple sur l'EC2 ; HTTPS demanderait un nom de domaine et un certificat.
- Jenkins tourne sur un poste de l'équipe : le webhook dépend d'un tunnel ngrok qui doit rester actif.
- Les alertes s'affichent dans Prometheus et Grafana ; aucun e-mail n'est envoyé (il faudrait Alertmanager).
- Un seul serveur EC2 : pas de haute disponibilité. Les manifestes Kubernetes préparent cette évolution.
