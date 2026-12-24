# Guide d'installation et d'utilisation — Maison Atlas

Ce guide explique comment installer la boutique, la faire tourner en local, mettre en place la chaîne CI/CD,
la déployer sur AWS et l'utiliser. Chaque partie peut se suivre seule.

| Partie | Pour qui | Durée |
|---|---|---|
| 1. Prérequis | tout le monde | 15 min |
| 2. Lancer la boutique en local | développeur | 10 min |
| 3. Installer Jenkins | responsable CI/CD | 20 min |
| 4. Déployer sur AWS | responsable infrastructure | 30 min |
| 5. Supervision | exploitation | 5 min |
| 6. Utiliser l'application | client, administrateur | — |
| 7. Dépannage | tout le monde | — |

---

## 1. Prérequis

| Outil | Version | Usage |
|---|---|---|
| Git | 2.40 ou plus | récupérer le code |
| Docker Desktop | 4.x (moteur Docker 27 ou plus) | conteneurs, Jenkins, supervision |
| Node.js | 20 ou plus | uniquement pour développer sans Docker |
| Terraform | 1.10 ou plus | uniquement pour l'infrastructure AWS |
| AWS CLI | v2 | uniquement pour l'infrastructure AWS |

Mémoire conseillée pour Docker Desktop : **6 Go au moins** (8 Go sur un Mac Apple Silicon, à cause de l'émulation `amd64`).

Récupérer le code :

```bash
git clone https://github.com/IbtissamIraoui/boutique.git
cd boutique
```

> **Règle d'équipe** : aucun mot de passe, clé AWS ou jeton dans Git. Les fichiers `.env`, `*.tfvars`, `*.tfstate`
> et `k8s/.env` sont ignorés ; seuls leurs modèles `.example` sont versionnés.

---

## 2. Lancer la boutique en local

### 2.1 Avec Docker Compose (recommandé)

Une seule commande démarre la base, applique les migrations et le catalogue, puis lance l'application,
Prometheus et Grafana :

```bash
docker compose up -d --build
docker compose ps
```

La première construction prend environ 10 minutes ; les suivantes sont beaucoup plus rapides grâce au cache.

| Service | Adresse | Résultat attendu |
|---|---|---|
| Boutique | http://localhost:3000 | page d'accueil Maison Atlas |
| Santé | http://localhost:3000/api/health | `"status":"ok"` et `"database":{"status":"up"}` |
| Prometheus | http://localhost:9090/targets | cible `boutique` en **UP** |
| Grafana | http://localhost:3001 (`admin` / `admin`) | dossier *Maison Atlas* |

Le service `migrate` apparaît comme terminé (code 0) : c'est normal, il s'arrête après avoir préparé la base
(19 produits chargés).

Arrêter : `docker compose down` (les données restent). Tout effacer, base comprise : `docker compose down -v`.

Un port est déjà pris ? Sous PowerShell : `$env:APP_PORT='3100'; docker compose up -d`
(autres variables : `GRAFANA_PORT`, `PROMETHEUS_PORT`).

### 2.2 Sans Docker (développement)

Il faut un PostgreSQL 15 ou plus déjà installé.

```bash
npm install
cp .env.example .env          # adapter DATABASE_URL ; AUTH_SECRET doit faire 32 caractères minimum
npx prisma migrate dev        # crée les tables
npm run db:seed               # charge le catalogue
npm run dev                   # http://localhost:3000
```

| Commande | Rôle |
|---|---|
| `npm test` | tests Vitest, rapport JUnit dans `reports/junit.xml` |
| `npm run test:coverage` | tests + couverture dans `coverage/lcov.info` |
| `npm run lint` | analyse ESLint |
| `npm run typecheck` | vérification TypeScript |
| `npm run build` | build de production |

---

## 3. Installer Jenkins (CI/CD)

### 3.1 Démarrer Jenkins

Jenkins tourne dans un conteneur qui contient déjà Node.js 20, Docker CLI, AWS CLI v2 et les plugins nécessaires.

```bash
cd jenkins
docker compose up -d --build
```

Si le port 8080 est déjà utilisé : `JENKINS_PORT=8090 docker compose up -d --build` (PowerShell : `$env:JENKINS_PORT='8090'`).

### 3.2 Premier démarrage

1. Ouvrir http://127.0.0.1:8080 (ou le port choisi).
2. Récupérer le mot de passe de déblocage :
   ```bash
   docker exec boutique-jenkins cat /var/jenkins_home/secrets/initialAdminPassword
   ```
3. Choisir **Installer les plugins suggérés**, puis créer son compte administrateur (ne pas garder le compte `admin` par défaut).

### 3.3 Créer le job

*Nouveau Item* → nom `boutique` → type **Pipeline** → *Pipeline script from SCM* :

| Champ | Valeur |
|---|---|
| SCM | Git |
| Repository URL | `https://github.com/IbtissamIraoui/boutique.git` |
| Branch | `*/main` |
| Script Path | `Jenkinsfile` |

Cocher *GitHub hook trigger for GITScm polling*, enregistrer, puis cliquer sur **Lancer un build**.

### 3.4 Identifiants et variables

*Administrer Jenkins* → *Credentials* → *Global* :

| ID | Type | Contenu | Fourni par |
|---|---|---|---|
| `aws-ecr` | AWS Credentials | clé de l'utilisateur IAM Jenkins | `terraform output` (partie 4) |
| `ec2-ssh` | SSH Username with private key | utilisateur `ec2-user`, clé `~/.ssh/boutique-ec2` | partie 4 |
| `sonar-token` | Secret text | jeton SonarQube | SonarQube |

*Administrer Jenkins* → *System* → *Variables d'environnement globales* :

| Variable | Valeur |
|---|---|
| `EC2_HOST` | `terraform output -raw ec2_public_ip` |
| `SONARQUBE_ENABLED` | `true`, une fois le serveur SonarQube déclaré sous le nom `sonarqube` |

Tant qu'un identifiant manque, l'étape correspondante est ignorée ou échoue proprement : le pipeline ne publie jamais une image non testée.

### 3.5 Le pipeline

| Étape | Ce qu'elle fait | Quand |
|---|---|---|
| Checkout | récupère le code, calcule le tag `<build>-<commit>` | toujours |
| Install | `npm ci`, `prisma generate` | toujours |
| Qualité | lint et typecheck en parallèle | toujours |
| Tests | 97 tests, rapport JUnit, couverture | toujours |
| SonarQube + Quality Gate | analyse, arrêt si la Quality Gate échoue | si `SONARQUBE_ENABLED=true` |
| Build image Docker | `docker build --platform linux/amd64` | si un `Dockerfile` existe |
| Test de fumée | démarre l'image, vérifie `/api/health?probe=live` | si un `Dockerfile` existe |
| Push ECR | tags `<build>-<commit>` et `latest` | sur `main` (ou `FORCE_PUSH`) |
| Déploiement EC2 | `deploy/deploy.sh` par SSH | sur `main`, si `EC2_HOST` est défini |

### 3.6 Webhook GitHub

Jenkins doit être joignable depuis Internet. Sur un poste personnel, exposer son port avec un tunnel :

```bash
ngrok http 8080                          # sur Mac : caffeinate -i ngrok http 8080 (empêche la mise en veille)
```

Sur GitHub (propriétaire du dépôt) : *Settings* → *Webhooks* → *Add webhook* :
URL `https://<adresse-ngrok>/github-webhook/` (avec le `/` final), type `application/json`, événements *Pushes* et *Pull requests*.
Dans *Recent Deliveries*, le premier envoi doit être vert (code `200`).

---

## 4. Déployer sur AWS

Prérequis : un compte AWS, puis sur le poste qui lance Terraform :

```bash
aws configure                                                  # ses propres clés, région eu-west-3
ssh-keygen -t ed25519 -f ~/.ssh/boutique-ec2 -C boutique-ec2 -N ""
```

### 4.1 État partagé dans S3 (une seule fois)

```bash
cd infra/bootstrap
terraform init && terraform apply
terraform output -raw backend_hcl > ../aws/backend.hcl
```

### 4.2 Infrastructure

```bash
cd ../aws
cp terraform.tfvars.example terraform.tfvars    # clé publique SSH, son IP en /32, e-mail pour l'alerte de budget
terraform init -backend-config=backend.hcl
terraform plan
terraform apply
terraform output
```

Terraform crée : un VPC et son sous-réseau public, un pare-feu (HTTP ouvert, SSH limité à son IP), un serveur EC2 t3.micro
avec Docker et une IP fixe, le dépôt ECR `boutique`, les droits IAM et une alerte de budget (5 $ par défaut).

### 4.3 Brancher Jenkins et déployer

1. Copier les sorties Terraform dans Jenkins (credentials `aws-ecr`, `ec2-ssh` et variable `EC2_HOST`, voir 3.4).
2. Fusionner une pull request dans `main`, ou cliquer sur **Lancer un build**.
3. Le pipeline pousse l'image dans ECR, puis lance `deploy.sh` sur le serveur. Ce script :
   - crée au premier passage les secrets de la base et des sessions, **sur le serveur uniquement** ;
   - applique les migrations et le catalogue ;
   - démarre la nouvelle version et vérifie `/api/health` ;
   - revient à la version précédente si la santé ne répond pas.
4. La boutique est en ligne sur `http://<EC2_HOST>`.

### 4.4 Après la démonstration

```bash
cd infra/aws && terraform destroy
```

L'adresse IPv4 publique est facturée par AWS (environ 3,6 $ par mois) : ne pas laisser l'infrastructure allumée.
Le bucket d'état (`infra/bootstrap`) est protégé et reste en place.

### 4.5 Variante Kubernetes

Avec le cluster de Docker Desktop (*Settings* → *Kubernetes* → *Enable*) :

```bash
docker build -t boutique:local .
cp k8s/.env.example k8s/.env          # changer les deux valeurs
kubectl apply -k k8s
kubectl -n maison-atlas get pods      # 2 pods boutique et 1 pod db en Running
kubectl -n maison-atlas port-forward svc/app 8081:80     # http://localhost:8081
```

---

## 5. Supervision

| Élément | Où | Contenu |
|---|---|---|
| Métriques | `/api/metrics` | requêtes, erreurs, latence, mémoire, commandes, chiffre d'affaires, connexions |
| Prometheus | http://localhost:9090 | collecte toutes les 15 s, 3 règles d'alerte |
| Grafana | http://localhost:3001 | tableau de bord *Maison Atlas — supervision* |

| Alerte | Se déclenche si | Gravité |
|---|---|---|
| `BoutiqueInaccessible` | la boutique ne répond plus pendant 1 minute | critique |
| `BoutiqueTauxErreursEleve` | plus de 5 % d'erreurs serveur sur 5 minutes | critique |
| `BoutiqueLatenceElevee` | 95 % des requêtes ne répondent pas en moins de 1 s, pendant 5 minutes | avertissement |

Tester une alerte : `docker compose stop app`, attendre environ 1 min 30, puis ouvrir http://localhost:9090/alerts :
`BoutiqueInaccessible` passe à *Firing*. Relancer avec `docker compose start app`.

---

## 6. Utiliser l'application

### 6.1 Côté client

| Page | Adresse | Ce qu'on y fait |
|---|---|---|
| Accueil | `/` | découvrir la collection, portant interactif |
| Catalogue | `/catalogue` | filtrer par rayon : hauts, pantalons, casquettes, chaussures (`/catalogue?rayon=pantalons`) |
| Fiche produit | `/produit/<id>` | choisir la taille et la couleur, ajouter au panier |
| Cabine d'essayage 3D | `/essayage` | essayer une tenue complète sur un avatar femme ou homme, puis « Tout ajouter » au panier |
| Panier | `/panier` | modifier les quantités (le panier reste dans le navigateur) |
| Inscription / connexion | `/inscription`, `/connexion` | créer un compte (mot de passe haché) |
| Commande | `/commande` | valider la commande (connexion obligatoire) ; prix recalculés et stock vérifié par le serveur |
| Compte | `/compte` | historique des commandes |

Parcours de démonstration : catalogue → fiche produit → cabine 3D → panier → inscription → commande → compte.

### 6.2 Côté exploitation

| Question | Où regarder |
|---|---|
| L'application tourne-t-elle ? | `/api/health` |
| Quelle version est en ligne ? | champ `version` de `/api/health` (tag `<build>-<commit>`) |
| Le dernier build est-il passé ? | Jenkins, job `boutique`, *Stage View* |
| Les tests sont-ils verts ? | Jenkins, onglet *Test Result* |
| Quelle image est publiée ? | artefact `ecr-image.txt` du build, console ECR |
| Le site est-il lent ou en erreur ? | Grafana et http://localhost:9090/alerts |

---

## 7. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `port is already allocated` | un autre programme utilise le port | changer `APP_PORT`, `GRAFANA_PORT` ou `JENKINS_PORT` |
| Jenkins inaccessible sur `localhost` | conflit IPv4 / IPv6 | utiliser `http://127.0.0.1:<port>` |
| Étape Tests en échec : `Cannot find dependency '@vitest/coverage-v8'` | dépendances anciennes | `git pull` puis relancer le build |
| Webhook en rouge, erreur `ERR_NGROK_3200` | tunnel ngrok arrêté (mise en veille du poste) | relancer ngrok, puis *Redeliver* dans GitHub |
| Build Docker très lent ou arrêté | mémoire Docker insuffisante | donner 6 à 8 Go à Docker Desktop |
| Service `migrate` en erreur | base inaccessible ou mot de passe changé | `docker compose logs migrate` ; si besoin `docker compose down -v` (efface la base) |
| Connexion qui ne tient pas sur l'EC2 | cookie `Secure` refusé en HTTP | vérifier `COOKIE_SECURE=false` dans `deploy/docker-compose.yml` |
| Étape Push ECR en échec | credential `aws-ecr` absent ou incorrect | vérifier l'ID `aws-ecr` dans Jenkins |
| Déploiement : `Permission denied (publickey)` | clé ou IP non autorisée | vérifier `ec2-ssh` et `ssh_allowed_cidrs` (son IP a pu changer) |
| Tableau de bord Grafana vide | pas encore de trafic | naviguer sur le site et attendre une minute |
