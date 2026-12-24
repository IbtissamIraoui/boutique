# Jenkins — chaîne CI/CD (US13, US14, US16)

Responsable : Ibtissam.

## 1. Démarrer Jenkins (US13)

Prérequis : Docker Desktop (Windows/Mac) ou Docker Engine (Linux).

```bash
cd jenkins
docker compose up -d --build
docker exec boutique-jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

Si le port 8080 est déjà pris sur la machine, choisir un autre port :
`$env:JENKINS_PORT='8090'; docker compose up -d` (PowerShell) ou `JENKINS_PORT=8090 docker compose up -d` (bash),
puis ouvrir http://127.0.0.1:8090.

Ouvrir http://localhost:8080, coller le mot de passe, choisir **« Installer les plugins suggérés »**
(les plugins du projet sont déjà dans l'image, voir `plugins.txt`), puis créer le compte administrateur.

L'image (`jenkins/Dockerfile`) ajoute à Jenkins LTS :

| Outil | Usage dans le pipeline |
|---|---|
| Node.js 22 | `npm ci`, lint, typecheck, tests, analyse SonarQube |
| Docker CLI | build et test de l'image (démon de l'hôte via `/var/run/docker.sock`) |
| AWS CLI v2 | connexion à ECR et push |

Vérifier :

```bash
docker exec boutique-jenkins sh -c "node -v && docker version --format '{{.Client.Version}}' && aws --version"
```

Arrêter : `docker compose down` (les données restent dans le volume `jenkins_home`).

## 2. Identifiants (jamais dans Git)

*Administrer Jenkins → Credentials → System → Global → Add Credentials*

| ID | Type | Contenu | Fourni par |
|---|---|---|---|
| `aws-ecr` | AWS Credentials | Access key + secret de l'utilisateur IAM Jenkins (droits push ECR) | Safaa (US10) |
| `github-token` | Username with password | Compte GitHub + token (si le dépôt est privé) | Ibtissam |

Droits IAM minimaux pour `aws-ecr` : `ecr:GetAuthorizationToken`, `ecr:BatchCheckLayerAvailability`,
`ecr:InitiateLayerUpload`, `ecr:UploadLayerPart`, `ecr:CompleteLayerUpload`, `ecr:PutImage`,
`ecr:BatchGetImage`, et `sts:GetCallerIdentity`.

## 3. Créer le job (US14)

*New Item → `boutique` → Pipeline* (ou *Multibranch Pipeline* pour construire chaque branche) :

- **Definition** : *Pipeline script from SCM* → Git
- **Repository URL** : `https://github.com/IbtissamIraoui/boutique.git` (+ credential `github-token` si privé)
- **Branch** : `*/main`
- **Script Path** : `Jenkinsfile`
- Cocher **GitHub hook trigger for GITScm polling** (webhook, US15).

## 4. Le pipeline (`Jenkinsfile` à la racine)

| Étape | Commande | Condition |
|---|---|---|
| Checkout | `checkout scm`, calcule le tag `<build>-<commit>` | toujours |
| Install | `npm ci`, `prisma generate` | toujours |
| Qualité | `npm run lint` et `npm run typecheck` en parallèle | toujours |
| Tests | `npm run test:coverage`, rapport JUnit publié, `lcov.info` archivé | toujours |
| Build image Docker | `docker build -t boutique:<tag> .` | `Dockerfile` présent (US06) |
| Test de fumée | lance l'image, attend `200` sur `/api/health?probe=live` (US03) | `Dockerfile` présent |
| Push ECR (US16) | `aws ecr get-login-password` → tags `<tag>` et `latest` → `docker push` | branche `main` (ou paramètre `FORCE_PUSH`) |

Tant que le `Dockerfile` d'Ikrame n'est pas fusionné, le pipeline s'arrête proprement après les tests.

Variables à ajuster lors de l'intégration (bloc `environment` du `Jenkinsfile`) :

| Variable | Valeur provisoire | À confirmer par |
|---|---|---|
| `AWS_REGION` | `eu-west-3` | Safaa |
| `ECR_REPOSITORY` | `boutique` | Safaa |
| `AWS_CREDENTIALS_ID` | `aws-ecr` | Safaa |
| `APP_PORT` | `3000` | Ikrame |

L'image publiée est notée dans l'artefact `ecr-image.txt` du build ; le déploiement EC2 (US17) tire `boutique:latest`.

## 5. Dépannage

| Symptôme | Cause probable |
|---|---|
| `permission denied ... docker.sock` | le conteneur doit tourner en `root` (déjà le cas dans `docker-compose.yml`) |
| `Unable to locate credentials` | credential `aws-ecr` absent ou ID différent |
| `RepositoryNotFoundException` | dépôt ECR pas encore créé par Terraform (US10) ou mauvaise région |
| Test de fumée en échec | voir les logs du conteneur affichés par l'étape ; vérifier le port 3000 |
