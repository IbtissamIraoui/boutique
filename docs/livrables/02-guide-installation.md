# Guide d’installation et d’utilisation

Application Maison Atlas : boutique en ligne et chaîne CI/CD. Versions à imprimer : [PDF](guide-installation.pdf), [Word](guide-installation.docx).

## Objectifs

À la fin de ce guide, vous saurez :

- installer et lancer la boutique Maison Atlas sur votre machine ;
- utiliser l’application et vérifier qu’elle fonctionne ;
- installer Jenkins et exécuter le pipeline CI/CD ;
- déployer l’application sur AWS et la surveiller.

Les parties 1 à 3 suffisent pour essayer l’application. Les parties 4 à 6 concernent la chaîne DevOps.

## Partie 1 : Préparation

### 1.1 Outils nécessaires

| Outil | Version | Utilisé pour |
|---|---|---|
| Git | 2.40 ou plus | toutes les parties |
| Docker Desktop | 4.x, avec 6 Go de mémoire | toutes les parties |
| ngrok et un compte ngrok | 3.x | partie 4.4 |
| Terraform | 1.10 ou plus | partie 5 |
| AWS CLI et un compte AWS | v2 | partie 5 |

**Remarque :** sous Windows, tapez toutes les commandes dans **Git Bash** (installé avec Git). Sous Mac ou Linux, utilisez le terminal. Docker Desktop doit être démarré.

### 1.2 Récupérer le projet

```bash
git clone https://github.com/IbtissamIraoui/boutique.git
cd boutique
```

## Partie 2 : Lancer l’application en local

1. Placez-vous dans le dossier `boutique`, puis lancez tous les services :

   ```bash
   docker compose up -d --build
   ```

La première construction dure environ 10 minutes. La commande crée la base de données, charge les 19 produits du catalogue, puis démarre la boutique, Prometheus et Grafana.

2. Vérifiez l’état des services :

   ```bash
   docker compose ps -a
   ```

**Résultat attendu :** `db`, `app`, `prometheus` et `grafana` sont démarrés. `migrate` est arrêté avec le code 0 : c’est normal, il sert seulement à préparer la base.

3. Ouvrez les adresses suivantes dans le navigateur :

| Service | Adresse | Résultat attendu |
|---|---|---|
| Boutique | http://localhost:3000 | page d’accueil |
| État de santé | http://localhost:3000/api/health | "status":"ok" |
| Prometheus | http://localhost:9090/targets | cible boutique : UP |
| Grafana | http://localhost:3001 | connexion : admin / admin |

4. Pour arrêter l’application en gardant les données :

   ```bash
   docker compose down
   ```

**Remarque :** `docker compose down -v` efface aussi la base de données. Si le port 3000 est déjà pris, choisissez-en un autre : `APP_PORT=3100 docker compose up -d`.

## Partie 3 : Utiliser l’application

### 3.1 Parcours d’un client

1. **Catalogue.** Ouvrez `/catalogue` et filtrez les articles par rayon : hauts, pantalons, casquettes, chaussures.
2. **Fiche produit.** Cliquez sur un article, choisissez la taille et la couleur, puis ajoutez-le au panier.
3. **Cabine d’essayage.** Ouvrez `/essayage`, choisissez un avatar et composez une tenue en 3D.
4. **Panier.** Ouvrez `/panier` pour modifier les quantités.
5. **Compte.** Créez un compte dans `/inscription`, ou connectez-vous dans `/connexion`.
6. **Commande.** Validez la commande dans `/commande`. Il faut être connecté.

**Résultat attendu :** la commande apparaît dans l’historique, à la page `/compte`.

### 3.2 Fonctionnement interne

L’application est écrite avec Next.js. Elle enregistre les produits, les comptes et les commandes dans une base PostgreSQL, à travers Prisma. Au moment de la commande, le serveur recalcule les prix et vérifie le stock : il ne fait pas confiance au navigateur. Les mots de passe sont hachés avant d’être enregistrés.

Deux adresses servent à l’exploitation : `/api/health` indique si l’application et sa base répondent, `/api/metrics` fournit les mesures lues par Prometheus.

## Partie 4 : Installer Jenkins et lancer le pipeline

### 4.1 Démarrer Jenkins

1. Depuis le dossier `boutique` :

   ```bash
   cd jenkins
   docker compose up -d --build
   ```

2. Attendez une minute, puis affichez le journal. Le mot de passe de premier démarrage est écrit entre deux lignes d’étoiles :

   ```bash
   docker logs boutique-jenkins
   ```

3. Ouvrez http://127.0.0.1:8080, collez ce mot de passe, choisissez **Installer les plugins suggérés**, puis créez votre compte administrateur.

**Remarque :** si le port 8080 est déjà pris : `JENKINS_PORT=8090 docker compose up -d`.

### 4.2 Créer le job

1. Cliquez sur **Nouveau Item**, tapez le nom `boutique`, choisissez **Pipeline**.
2. Dans la section Pipeline, choisissez **Pipeline script from SCM**, puis remplissez :
   - SCM : Git
   - Repository URL : `https://github.com/IbtissamIraoui/boutique.git`
   - Branch : `*/main`
   - Script Path : `Jenkinsfile`
3. Cochez **GitHub hook trigger for GITScm polling** et enregistrez.
4. Cliquez sur **Lancer un build**.

**Résultat attendu :** les étapes Checkout, Install, Lint, Typecheck, Tests, Build image Docker et Test de fumée sont vertes.

**Remarque :** sans la configuration AWS de la partie 5, l’étape Push ECR échoue sur la branche `main`. C’est normal à ce stade.

### 4.3 Étapes du pipeline

| Étape | Rôle |
|---|---|
| Checkout, Install | récupérer le code et installer les dépendances |
| Lint, Typecheck, Tests | vérifier le code (106 tests) |
| SonarQube, Quality Gate | analyser la qualité ; actif si SONARQUBE_ENABLED vaut true |
| Build image, Test de fumée | construire l’image Docker et vérifier qu’elle démarre |
| Push ECR | publier l’image sur AWS, depuis la branche main |
| Déploiement EC2 | mettre l’image en ligne ; actif si EC2_HOST est renseigné |

Une étape en échec arrête le pipeline : une version défectueuse n’est jamais publiée.

### 4.4 Déclenchement automatique (webhook)

1. Rendez Jenkins accessible depuis Internet avec ngrok, et laissez cette fenêtre ouverte :

   ```bash
   ngrok http 8080
   ```

2. Sur GitHub : **Settings > Webhooks > Add webhook**. Payload URL : `https://<adresse-ngrok>/github-webhook/` (avec le `/` final). Content type : `application/json`.

**Résultat attendu :** dans **Recent Deliveries**, l’envoi est vert (code 200). Chaque push lance maintenant un build.

## Partie 5 : Déployer sur AWS

**Remarque :** AWS facture l’adresse IP publique. Détruisez l’infrastructure après usage (étape 7).

1. Configurez vos clés AWS (région `eu-west-3`) et créez une clé SSH :

   ```bash
   aws configure
   ssh-keygen -t ed25519 -f ~/.ssh/boutique-ec2 -N ""
   ```

2. Depuis le dossier `boutique`, créez le stockage de l’état Terraform (une seule fois) :

   ```bash
   cd infra/bootstrap
   terraform init
   terraform apply
   terraform output -raw backend_hcl > ../aws/backend.hcl
   ```

3. Préparez le fichier de variables :

   ```bash
   cd ../aws
   cp terraform.tfvars.example terraform.tfvars
   ```

Dans `terraform.tfvars`, indiquez votre clé publique (contenu de `~/.ssh/boutique-ec2.pub`), votre adresse IP suivie de `/32` et votre e-mail.

4. Créez l’infrastructure :

   ```bash
   terraform init -backend-config=backend.hcl
   terraform plan
   terraform apply
   ```

5. Dans Jenkins, ouvrez **Administrer Jenkins** et ajoutez les éléments suivants :

| Nom | Type | Valeur |
|---|---|---|
| aws-ecr | Credential AWS | terraform output jenkins_access_key_id<br>terraform output -raw jenkins_secret_access_key |
| ec2-ssh | Credential SSH, utilisateur ec2-user | contenu du fichier ~/.ssh/boutique-ec2 |
| EC2_HOST | Variable d’environnement globale | terraform output -raw ec2_public_ip |

6. Lancez un build du job `boutique`.

**Résultat attendu :** toutes les étapes sont vertes et la boutique s’ouvre à l’adresse `http://<EC2_HOST>`. Si l’application ne répond pas après la mise à jour, le script de déploiement remet la version précédente.

7. Après la démonstration, depuis `infra/aws`, supprimez l’infrastructure :

   ```bash
   terraform destroy
   ```

## Partie 6 : Surveiller l’application

1. Lancez l’application en local (partie 2) et visitez quelques pages de la boutique.
2. Dans Grafana (http://localhost:3001), ouvrez le dossier **Maison Atlas** : le tableau de bord affiche les requêtes, la latence, les erreurs et la mémoire.
3. Provoquez une panne :

   ```bash
   docker compose stop app
   ```

4. Attendez environ 1 min 30, puis ouvrez http://localhost:9090/alerts.

**Résultat attendu :** l’alerte `BoutiqueInaccessible` est à l’état **Firing**.

5. Relancez l’application :

   ```bash
   docker compose start app
   ```

## Problèmes fréquents

| Message ou symptôme | Solution |
|---|---|
| port is already allocated | changer APP_PORT, GRAFANA_PORT ou JENKINS_PORT |
| Le service migrate est en erreur | lire docker compose logs migrate |
| Construction Docker très lente ou arrêtée | donner 6 à 8 Go de mémoire à Docker Desktop |
| Webhook rouge, erreur ERR_NGROK_3200 | relancer ngrok, puis cliquer sur Redeliver dans GitHub |
| Push ECR en échec | vérifier le credential aws-ecr dans Jenkins |
| Permission denied (publickey) | vérifier ec2-ssh et l’adresse IP dans terraform.tfvars |
| Tableau de bord Grafana vide | visiter la boutique et attendre une minute |

**Règle de sécurité :** ne mettez jamais de mot de passe, de clé AWS ou de jeton dans Git. Les fichiers `.env` et `terraform.tfvars` restent sur votre machine.
