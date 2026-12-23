# Infrastructure AWS (US09, US10, US11, US15, US17)

Responsable : **Safaa**. Tout est décrit en code avec Terraform ; aucun secret n'est dans Git.

```
                         GitHub (push)
                              │ webhook (US15)
                              ▼
                           Jenkins ── lint · typecheck · tests · build · test de fumée
                              │ docker push (credential « aws-ecr », US10)
                              ▼
   ┌──────────────────────── AWS · eu-west-3 ────────────────────────┐
   │  S3 : état Terraform (US11)          ECR « boutique » (US10)    │
   │                                         │ pull (rôle IAM EC2)   │
   │  VPC 10.20.0.0/16 ─ sous-réseau public  ▼                       │
   │      EC2 t3.micro + Elastic IP ── Docker : app :80 + PostgreSQL │
   └──────────────────────────────────▲──────────────────────────────┘
                                      │ SSH « ec2-ssh » (US17, deploy/deploy.sh)
                                   Jenkins
```

| Dossier | User story | Contenu |
|---|---|---|
| `infra/bootstrap/` | US11 | Bucket S3 de l'état : versionné, chiffré, privé, HTTPS seulement, protégé contre la suppression |
| `infra/aws/` | US09, US10 | VPC, sous-réseau, passerelle Internet, pare-feu, EC2 + Docker, Elastic IP, ECR, IAM, alerte de budget |
| `infra/github-webhook/` | US15 | Webhook GitHub → Jenkins (`/github-webhook/`) |
| `deploy/` | US17 | `docker-compose.yml` de production et `deploy.sh` (migrations, santé, retour arrière) |
| `Jenkinsfile` | US17 | Étape « Déploiement EC2 » après le push ECR |

## Prérequis

```bash
brew install terraform awscli
aws configure            # tes propres clés AWS, région eu-west-3 (ne jamais les committer)
ssh-keygen -t ed25519 -f ~/.ssh/boutique-ec2 -C boutique-ec2 -N ""
```

## 1. État partagé dans S3 (US11) — une seule fois

```bash
cd infra/bootstrap
terraform init
terraform apply
terraform output -raw backend_hcl > ../aws/backend.hcl
```

## 2. Infrastructure (US09, US10)

```bash
cd ../aws
cp terraform.tfvars.example terraform.tfvars   # puis adapter : clé publique, ton IP, e-mail
terraform init -backend-config=backend.hcl
terraform plan
terraform apply
terraform output
```

Le verrou `use_lockfile` empêche deux membres d'appliquer en même temps.

## 3. Brancher Jenkins

Dans Jenkins (*Administrer Jenkins*) :

| Élément | Type | Valeur |
|---|---|---|
| Credential `aws-ecr` | AWS Credentials | `terraform output jenkins_access_key_id` et `terraform output -raw jenkins_secret_access_key` |
| Credential `ec2-ssh` | SSH Username with private key | utilisateur `ec2-user`, clé `~/.ssh/boutique-ec2` |
| Variable globale `EC2_HOST` | *Système → Variables d'environnement* | `terraform output -raw ec2_public_ip` |

## 4. Webhook GitHub (US15)

Jenkins doit être joignable depuis Internet. S'il tourne sur un poste : `ngrok http 8080`.

```bash
cd infra/github-webhook
export GITHUB_TOKEN=...        # jeton GitHub avec le droit admin:repo_hook
terraform init
terraform apply -var 'jenkins_url=https://xxxx.ngrok-free.app'
```

## 5. Déploiement (US17)

Automatique : chaque push sur `main` → pipeline → image dans ECR → `deploy/deploy.sh` sur l'EC2.
Le script :

1. crée au premier déploiement les secrets (`POSTGRES_PASSWORD`, `AUTH_SECRET`) dans `~/boutique/.env`, sur le serveur seulement ;
2. se connecte à ECR avec le rôle IAM du serveur (aucune clé stockée) ;
3. lance PostgreSQL, applique les migrations Prisma et le catalogue ;
4. démarre la nouvelle version et vérifie `/api/health` ;
5. en cas d'échec, revient à la version précédente et le pipeline passe en rouge.

Contrat avec l'image Docker (US06) : l'app écoute sur le port 3000, lit `DATABASE_URL` et `AUTH_SECRET`,
et l'image contient la CLI Prisma (`npx prisma migrate deploy`).

## Coûts et nettoyage

- t3.micro, 20 Go gp3 et ECR limité à 10 images : dans l'offre gratuite la première année.
  L'IPv4 publique est facturée par AWS (environ 3,6 $/mois).
- L'alerte de budget envoie un e-mail à 80 % (prévision) et 100 % du seuil (5 $ par défaut).
- Après la démo :

```bash
cd infra/aws && terraform destroy
```

Le bucket d'état (`infra/bootstrap`) est protégé et reste en place.

## Vérifications

```bash
terraform fmt -recursive -check infra
terraform -chdir=infra/aws init -backend=false && terraform -chdir=infra/aws validate
```
