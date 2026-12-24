# Product Backlog — Maison Atlas (projet DevOps)

Product Owner : **Ibtissam** · Scrum Master : **Douaa** · Équipe : Safaa, Douaa, Ikrame, Ibtissam

Format : *En tant que … je veux … afin de …*. Points en suite de Fibonacci simplifiée (1, 2, 3, 5).
Priorité : **H** (haute, nécessaire à la chaîne CI/CD), **M** (moyenne), **B** (basse).

## Vue d'ensemble

| ID | User story | Responsable | Points | Priorité | Statut |
|---|---|---|---|---|---|
| US01 | Dépôt Git | Douaa | 2 | H | Fait |
| US02 | Backlog produit | Ibtissam | 1 | H | Fait |
| US03 | API Health | Ibtissam | 1 | H | Fait |
| US04 | Tests automatisés | Douaa | 3 | H | Fait |
| US05 | API Metrics | Douaa | 3 | M | Fait |
| US06 | Dockerfile | Ikrame | 3 | H | Fait |
| US07 | Docker Compose | Ikrame | 3 | M | Fait |
| US08 | Kubernetes | Ikrame | 5 | B | En cours |
| US09 | Terraform | Safaa | 5 | H | En cours |
| US10 | ECR + IAM | Safaa | 2 | H | En cours |
| US11 | État Terraform dans S3 | Safaa | 2 | M | En cours |
| US12 | SonarQube | Douaa | 3 | M | En cours |
| US13 | Installation Jenkins | Ibtissam | 3 | H | Fait |
| US14 | Jenkinsfile | Ibtissam | 5 | H | Fait |
| US15 | Webhook GitHub → Jenkins | Safaa | 2 | M | Fait |
| US16 | Push de l'image vers ECR | Ibtissam | 3 | H | En cours |
| US17 | Déploiement EC2 | Safaa | 5 | H | En cours |
| US18 | Prometheus | Ikrame | 3 | M | Fait |
| US19 | Grafana | Ikrame | 3 | M | Fait |
| US20 | Alertes | Ikrame | 2 | B | Fait |
| | **Total** | | **59** | | |

## Avancement au 24/12/2026

| Statut | User stories | Points |
|---|---|---|
| Fait | US01, US02, US03, US04, US05, US06, US07, US13, US14, US15, US18, US19, US20 | 34 |
| En cours | US08, US09, US10, US11, US12, US16, US17 | 25 |
| À faire | — | 0 |
| **Total** | 20 | **59** |

Le code des 20 user stories est dans `main`. « En cours » signifie que le code est livré mais pas encore validé en conditions réelles :

| US | Ce qui reste pour passer à « Fait » |
|---|---|
| US08 Kubernetes | Déployer sur un cluster (minikube ou kind) et vérifier les sondes |
| US09, US10, US11 Terraform, ECR + IAM, état S3 | `terraform apply` de `infra/bootstrap` puis `infra/aws` |
| US12 SonarQube | Activer l'analyse dans Jenkins (`SONARQUBE_ENABLED=true`, serveur `sonarqube`, credential `sonar-token`) |
| US16 Push ECR | Credential `aws-ecr` dans Jenkins, puis un build vert sur `main` |
| US17 Déploiement EC2 | Credential `ec2-ssh`, variable `EC2_HOST`, puis `/api/health` en 200 sur l'EC2 (le correctif `COOKIE_SECURE` pour le site en HTTP est fait) |

Vérifications déjà faites : build Jenkins vert (55 puis 97 tests), image Docker construite et test de fumée réussi, `docker compose` complet (migrations, 19 produits, santé avec la base), règles Prometheus validées par `promtool`, tableau de bord Grafana alimenté par Prometheus, alerte `BoutiqueInaccessible` déclenchée 87 s après l'arrêt de l'application, webhook GitHub → Jenkins reçu en vert. Le webhook dépend du tunnel ngrok sur le poste qui héberge Jenkins : il doit rester actif.

## Détail et critères d'acceptation

### US01 — Dépôt Git (Douaa, 2 pts)
En tant que développeur, je veux un dépôt Git partagé afin de versionner le code et travailler en équipe.
- Dépôt GitHub accessible aux 4 membres, branche `main` protégée.
- Une branche par membre ou par fonctionnalité, fusion par pull request.
- `.gitignore` exclut `node_modules`, `.next`, `.env`.

### US02 — Backlog produit (Ibtissam, 1 pt)
En tant que Product Owner, je veux un backlog priorisé afin que l'équipe sache quoi livrer et dans quel ordre.
- Les 20 user stories ont un responsable, des points et une priorité.
- Chaque story a des critères d'acceptation vérifiables.
- Le backlog est versionné dans `docs/backlog.md` et mis à jour à chaque sprint.

### US03 — API Health (Ibtissam, 1 pt)
En tant qu'opérateur, je veux un endpoint de santé afin que Docker, Kubernetes et le pipeline vérifient que l'application tourne.
- `GET /api/health` répond `200` si l'application et la base répondent, `503` sinon.
- `GET /api/health?probe=live` répond `200` sans interroger la base (liveness).
- La réponse contient `service`, `version`, `uptime`, `timestamp`.
- Couvert par `tests/api.test.ts`.

### US04 — Tests automatisés (Douaa, 3 pts)
En tant que développeur, je veux des tests automatisés afin de détecter les régressions avant le déploiement.
- `npm test` lance Vitest et produit `reports/junit.xml`.
- `npm run test:coverage` produit `coverage/lcov.info`.
- Les tests de l'API ne nécessitent pas de PostgreSQL (base simulée).

### US05 — API Metrics (Douaa, 3 pts)
En tant qu'opérateur, je veux exposer des métriques afin que Prometheus surveille l'application.
- `GET /api/metrics` renvoie le format texte Prometheus.
- Métriques par défaut de Node.js et compteurs métier (commandes, requêtes).

### US06 — Dockerfile (Ikrame, 3 pts)
En tant que DevOps, je veux une image Docker de l'application afin de l'exécuter partout de la même façon.
- `Dockerfile` à la racine, build multi-étapes, image finale légère.
- L'application écoute sur le port `3000`.
- `HEALTHCHECK` sur `/api/health?probe=live`.

### US07 — Docker Compose (Ikrame, 3 pts)
En tant que développeur, je veux lancer l'application et sa base en une commande afin de tester localement.
- `docker compose up` démarre l'application et PostgreSQL.
- Les migrations sont appliquées au démarrage.

### US08 — Kubernetes (Ikrame, 5 pts)
En tant que DevOps, je veux des manifestes Kubernetes afin de déployer l'application de façon résiliente.
- Deployment, Service, Secret, ConfigMap.
- Sondes liveness et readiness sur `/api/health`.

### US09 — Terraform (Safaa, 5 pts)
En tant que DevOps, je veux décrire l'infrastructure AWS en code afin de la recréer à l'identique.
- `terraform apply` crée le réseau, l'instance EC2 et le groupe de sécurité.
- Aucune clé AWS dans le dépôt.

### US10 — ECR + IAM (Safaa, 2 pts)
En tant que DevOps, je veux un registre d'images et des droits minimaux afin que Jenkins publie et qu'EC2 tire l'image.
- Dépôt ECR `boutique` créé par Terraform.
- Un utilisateur ou rôle IAM pour Jenkins (push) et un rôle pour EC2 (pull).

### US11 — État Terraform dans S3 (Safaa, 2 pts)
En tant qu'équipe, je veux partager l'état Terraform afin d'éviter les conflits.
- Backend S3 avec verrouillage.

### US12 — SonarQube (Douaa, 3 pts)
En tant que responsable qualité, je veux une analyse statique afin de suivre la qualité du code.
- Analyse lancée depuis le pipeline Jenkins, couverture importée depuis `coverage/lcov.info`.
- Quality Gate visible dans Jenkins.

### US13 — Installation Jenkins (Ibtissam, 3 pts)
En tant que DevOps, je veux un serveur Jenkins prêt à l'emploi afin d'automatiser la chaîne CI/CD.
- Jenkins démarre avec `docker compose up -d` dans `jenkins/`.
- L'image contient Docker CLI, AWS CLI v2 et Node.js 20.
- Les plugins nécessaires (Pipeline, Git, GitHub, Docker, AWS Credentials, JUnit, SonarQube) sont préinstallés.
- Les données Jenkins persistent dans un volume.

### US14 — Jenkinsfile (Ibtissam, 5 pts)
En tant que développeur, je veux un pipeline déclaratif versionné afin que chaque push soit vérifié automatiquement.
- Étapes : récupération du code, installation, lint, typecheck, tests (rapport JUnit publié), build de l'image, test de fumée, push ECR.
- Le pipeline échoue si une étape échoue.
- Aucun secret dans le Jenkinsfile : identifiants dans le gestionnaire de credentials Jenkins.

### US15 — Webhook GitHub → Jenkins (Safaa, 2 pts)
En tant que développeur, je veux que Jenkins démarre à chaque push afin d'avoir un retour rapide.
- Webhook GitHub vers `http://<jenkins>/github-webhook/`.

### US16 — Push de l'image vers ECR (Ibtissam, 3 pts)
En tant que DevOps, je veux publier l'image Docker validée dans ECR afin qu'EC2 la déploie.
- Push uniquement depuis `main`, après des tests réussis.
- Deux tags : `<build>-<commit>` (traçable) et `latest`.
- Connexion à ECR par `aws ecr get-login-password`, identifiants depuis Jenkins.

### US17 — Déploiement EC2 (Safaa, 5 pts)
En tant qu'utilisateur, je veux que la nouvelle version soit en ligne après chaque fusion afin de profiter des corrections.
- EC2 tire l'image `latest` depuis ECR et relance le conteneur.
- `/api/health` répond `200` après déploiement.

### US18 — Prometheus (Ikrame, 3 pts)
- Prometheus collecte `/api/metrics` toutes les 15 s.

### US19 — Grafana (Ikrame, 3 pts)
- Tableau de bord : requêtes, latence, mémoire, commandes.

### US20 — Alertes (Ikrame, 2 pts)
- Alerte si l'application ne répond plus pendant 1 minute ou si le taux d'erreurs dépasse 5 %.

## Conventions partagées (paramètres convenus pour avancer en parallèle)

| Élément | Valeur provisoire | Qui confirme |
|---|---|---|
| Port de l'application | `3000` | Ikrame |
| Chemin du Dockerfile | `./Dockerfile` (racine) | Ikrame |
| Endpoint de santé | `/api/health` (`?probe=live` sans base) | Ibtissam |
| Endpoint de métriques | `/api/metrics` | Douaa |
| Nom de l'image / dépôt ECR | `boutique` | Safaa |
| Région AWS | `eu-west-3` (Paris) | Safaa |
| Credential Jenkins AWS | `aws-ecr` (type *AWS Credentials*) | Safaa / Ibtissam |
| Credential Jenkins ID de compte AWS | `aws-account-id` (type *Secret text*) | Safaa |
