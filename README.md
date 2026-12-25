<div align="center">

<img src="docs/livrables/images/logo-ensa.png" alt="ENSA El Jadida" height="80">
&nbsp;&nbsp;&nbsp;&nbsp;
<img src="docs/livrables/images/logo-tri.png" alt="Département TRI" height="80">

# Maison Atlas

**Une boutique de vêtements en ligne et sa chaîne DevOps complète, du `git push` à la supervision.**

Projet DevOps 2026 · ENSA El Jadida, département TRI, filière ISIC 3

![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Jenkins](https://img.shields.io/badge/Jenkins-pipeline-D24939?logo=jenkins&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-manifestes-326CE5?logo=kubernetes&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-AWS-844FBA?logo=terraform&logoColor=white)

[Démarrage rapide](#démarrage-rapide) · [Pipeline](#pipeline-cicd) · [Déploiement](#déploiement) · [Supervision](#supervision) · [Documentation](#documentation) · [Équipe](#équipe)

</div>

![Page d'accueil de la boutique](docs/livrables/images/capture-accueil.jpg)

## Le projet

**Maison Atlas** permet de parcourir un catalogue de 19 articles, d'essayer une tenue en 3D sur un avatar, de créer un compte et de passer commande.

Autour de la boutique, nous avons construit une chaîne DevOps : chaque modification fusionnée dans `main` est testée, emballée dans une image Docker, publiée sur AWS et mise en ligne **sans action manuelle**.

| Résultat | Mesure |
|---|---|
| Du push au site en ligne | **5 min 15** (build n° 7) |
| Tests automatisés | **106**, tous réussis |
| Couverture de code (SonarQube) | **89,6 %** |
| Code dupliqué | **0 %** |
| Détection d'une panne | **87 secondes** |
| Backlog Scrum | **20 user stories sur 20**, 59 points |

*Mesures du 24 décembre 2026.*

<table>
  <tr>
    <td width="50%"><img src="docs/livrables/images/capture-catalogue.jpg" alt="Catalogue"></td>
    <td width="50%"><img src="docs/livrables/images/capture-cabine-3d.jpg" alt="Cabine d'essayage 3D"></td>
  </tr>
  <tr>
    <td align="center">Le catalogue</td>
    <td align="center">La cabine d'essayage 3D</td>
  </tr>
</table>

## Démarrage rapide

Il faut seulement [Git](https://git-scm.com) et [Docker Desktop](https://www.docker.com/products/docker-desktop/), démarré.

```bash
git clone https://github.com/IbtissamIraoui/boutique.git
cd boutique
docker compose up -d --build
```

La première construction dure environ 10 minutes. La commande crée la base, charge le catalogue, puis démarre tous les services :

| Service | Adresse |
|---|---|
| Boutique | http://localhost:3000 |
| État de santé | http://localhost:3000/api/health |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 (`admin` / `admin`, en local seulement) |

Pour arrêter en gardant les données : `docker compose down`. Si le port 3000 est déjà pris, changez `APP_PORT` dans un fichier `.env`.

<details>
<summary><b>Développer sans Docker</b> (Node.js 22 et PostgreSQL 16)</summary>

<br>

```bash
npm install
cp .env.example .env          # puis adapter DATABASE_URL et AUTH_SECRET
npx prisma migrate dev        # crée les tables
npm run db:seed               # charge le catalogue
npm run dev                   # http://localhost:3000
```

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | connexion à PostgreSQL |
| `AUTH_SECRET` | signature des sessions, 32 caractères minimum |
| `METRICS_TOKEN` | facultatif : protège `/api/metrics` |
| `COOKIE_SECURE` | facultatif : `false` pour servir la boutique en HTTP |

</details>

### Commandes utiles

| Commande | Rôle |
|---|---|
| `npm test` | tests unitaires et API (Vitest) |
| `npm run test:coverage` | tests avec couverture, pour SonarQube |
| `npm run lint` | analyse ESLint |
| `npm run typecheck` | vérification TypeScript |
| `npm run build` | build de production |
| `npm run db:deploy` | applique les migrations en production |

## Architecture

```mermaid
flowchart LR
  dev([Développeur]) -->|push| gh[GitHub]
  gh -->|webhook| jk

  subgraph CI[Intégration continue]
    jk[Jenkins] --> t[Tests] --> sq[SonarQube] --> img[Image Docker]
  end

  subgraph AWS[AWS, région Paris]
    ecr[(ECR)]
    subgraph EC2[Serveur EC2]
      app[Next.js] --> db[(PostgreSQL)]
    end
    s3[(S3, état Terraform)]
  end

  img -->|publication| ecr
  img -->|déploiement SSH| EC2
  ecr -->|téléchargement| app
  tf[Terraform] -->|crée| AWS
```

| Domaine | Outils |
|---|---|
| Application | Next.js 15, React 19, TypeScript, Tailwind CSS, Three.js |
| Données | PostgreSQL 16, Prisma |
| Qualité | Vitest, ESLint, SonarQube |
| CI/CD | Jenkins, webhook GitHub |
| Conteneurs | Docker, Docker Compose, Kubernetes |
| Infrastructure | Terraform, AWS (EC2, ECR, S3, IAM) |
| Supervision | Prometheus, Grafana |

Détail des composants : [document d'architecture](docs/livrables/01-architecture.md).

## Pipeline CI/CD

![Le pipeline CI/CD de Maison Atlas](docs/livrables/images/pipeline-usine.png)

Le [`Jenkinsfile`](Jenkinsfile) décrit les étapes. La première qui échoue arrête tout : une version défectueuse n'est jamais publiée.

| Étape | Ce qu'elle fait |
|---|---|
| Checkout, Install | récupère le code et installe les dépendances |
| Lint, Typecheck | contrôle le code, en parallèle |
| Tests | lance les 106 tests et mesure la couverture |
| SonarQube, Quality Gate | analyse la qualité, si `SONARQUBE_ENABLED` vaut `true` |
| Build image, Test de fumée | construit l'image, la démarre et interroge `/api/health` |
| Push ECR | publie l'image `<build>-<commit>`, depuis `main` |
| Déploiement EC2 | met l'image en ligne, si `EC2_HOST` est renseigné |

Code complet expliqué : [PDF](docs/livrables/code-source-pipeline.pdf) · Installer Jenkins : [`jenkins/README.md`](jenkins/README.md) · Brancher SonarQube : [guide](docs/douaa/07-sonarqube-jenkins.md).

## Déploiement

| Cible | Commande ou outil | Documentation |
|---|---|---|
| Local | `docker compose up -d --build` | [Démarrage rapide](#démarrage-rapide) |
| Kubernetes | `kubectl apply -k k8s` | [conteneurs](docs/ikrame/01-documentation-technique.md) |
| AWS | Terraform, puis Jenkins | [`infra/README.md`](infra/README.md) |

Sur AWS, [`deploy/deploy.sh`](deploy/deploy.sh) applique les migrations, vérifie la santé de l'application et **remet la version précédente** en cas d'échec.

La version de démonstration est à l'adresse http://35.181.230.217. Pour limiter les coûts, le serveur peut être arrêté en dehors des présentations.

## Supervision

![Tableau de bord Grafana](docs/livrables/images/capture-grafana.png)

L'application expose ses mesures sur `/api/metrics`. Prometheus les lit toutes les 15 secondes et Grafana les affiche : requêtes, latence, erreurs et mémoire. Cette supervision tourne dans l'environnement local.

| Alerte | Se déclenche quand |
|---|---|
| `BoutiqueInaccessible` | la boutique ne répond plus pendant 1 minute |
| `BoutiqueTauxErreursEleve` | plus de 5 % des réponses sont en erreur |
| `BoutiqueLatenceElevee` | la latence (95e centile) dépasse 1 seconde |

## API

| Route | Rôle |
|---|---|
| `POST /api/auth/register`, `login`, `logout` | inscription, connexion, déconnexion |
| `GET /api/auth/me` | client connecté |
| `GET /api/products` | catalogue, avec prix et stock |
| `GET` et `POST /api/orders` | commandes du client connecté |
| `GET /api/health` | santé de l'application et de la base (`?probe=live` : application seule) |
| `GET /api/metrics` | mesures pour Prometheus |

## Sécurité

- Mots de passe hachés avec bcrypt ; session signée dans un cookie `httpOnly`.
- Prix recalculés et stock vérifié par le serveur à chaque commande.
- Conteneur exécuté sans privilèges administrateur.
- Droits AWS minimaux : Jenkins peut publier une image, le serveur peut seulement la télécharger.
- Aucun secret dans Git : ils restent dans Jenkins ou dans des fichiers `.env` ignorés.

**Limites connues :** le site est servi en HTTP, sans certificat, et SonarQube signale 6 points de fiabilité à corriger.

## Organisation du dépôt

```text
app/          pages et API Next.js
components/   composants d'interface et cabine 3D
lib/          catalogue, authentification, métriques, moteur 3D
prisma/       schéma, migrations et données de départ
tests/        tests Vitest
jenkins/      image et configuration de Jenkins
sonar/        serveur SonarQube local
infra/        infrastructure AWS (Terraform)
deploy/       déploiement sur EC2
k8s/          manifestes Kubernetes
monitoring/   Prometheus, alertes et tableau de bord Grafana
docs/         livrables, rapport et documentation technique
```

## Documentation

| Document | Contenu |
|---|---|
| [Guide d'installation](docs/livrables/02-guide-installation.md) ([PDF](docs/livrables/guide-installation.pdf)) | installer, utiliser et déployer le projet pas à pas |
| [Livrables](docs/livrables/README.md) | architecture, cahier des charges, présentation |
| [Backlog](docs/backlog.md) | 20 user stories et leurs critères d'acceptation |
| [Tests et qualité](docs/douaa/01-documentation-technique.md) | Vitest, métriques, SonarQube |
| [Catalogue et style](docs/catalogue-et-style.md) | modifier les articles, les photos, les couleurs |
| [Cabine d'essayage 3D](docs/essayage-3d.md) | avatars, vêtements, matières |
| [Contribuer](CONTRIBUTING.md) | branches, commits et pull requests |

## Équipe

| Membre | Rôle | Domaine |
|---|---|---|
| **Ibtissam** | Product Owner | backlog, API Health, Jenkins, pipeline, push ECR |
| **Douaa** | Scrum Master | Git, tests, API Metrics, SonarQube |
| **Safaa** | Équipe de développement | Terraform, ECR et IAM, webhook, déploiement EC2 |
| **Ikrame** | Équipe de développement | Docker, Kubernetes, Prometheus, Grafana, alertes |

## Crédits

- Avatars 3D : [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), licence MIT ([texte](public/models/rocketbox/LICENSE.md)).
- Photos des pantalons, casquettes et chaussures : [Unsplash](https://unsplash.com/fr/licence).
