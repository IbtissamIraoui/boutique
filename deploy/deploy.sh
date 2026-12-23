#!/usr/bin/env bash
# US17 — déploie une image ECR sur ce serveur. Lancé par Jenkins via SSH :
#   bash ~/boutique/deploy.sh 123456789012.dkr.ecr.eu-west-3.amazonaws.com/boutique:42-abc1234
set -euo pipefail

IMAGE="${1:?usage : deploy.sh <image ECR complète>}"
cd "$(dirname "$0")"

REGISTRY="${IMAGE%%/*}"                    # 123….dkr.ecr.eu-west-3.amazonaws.com
REGION="$(echo "$REGISTRY" | cut -d. -f4)" # eu-west-3
TAG="${IMAGE##*:}"

# 1. Secrets générés une seule fois, sur le serveur uniquement.
if [ ! -f .env ]; then
  echo "Premier déploiement : génération des secrets"
  ( umask 077
    { echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)"
      echo "AUTH_SECRET=$(openssl rand -hex 32)"; } > .env )
fi

# 2. Version à déployer (gardée dans .env pour les commandes docker compose suivantes).
PREVIOUS="$(grep '^APP_IMAGE=' .env | cut -d= -f2- || true)"
sed -i '/^APP_IMAGE=/d;/^APP_VERSION=/d' .env
{ echo "APP_IMAGE=$IMAGE"; echo "APP_VERSION=$TAG"; } >> .env

# 3. Connexion à ECR grâce au rôle IAM du serveur (aucune clé stockée ici).
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY"

docker compose pull app
docker compose up -d db

# 4. Migrations de la base, puis catalogue (le seed est idempotent).
docker compose run --rm app npx prisma migrate deploy
docker compose run --rm app npx prisma db seed \
  || echo "Avertissement : seed non exécuté (outil absent de l'image ?)"

# 5. Nouvelle version.
docker compose up -d --remove-orphans app

# 6. Vérification de santé (app + base) ; retour à la version précédente en cas d'échec.
for i in $(seq 1 40); do
  if curl -fsS http://localhost/api/health >/dev/null; then
    echo "Déploiement réussi : $IMAGE (en ligne après $((i * 3)) s)"
    docker image prune -f >/dev/null
    exit 0
  fi
  sleep 3
done

echo "Échec : /api/health ne répond pas"
docker compose logs --tail 80 app || true
if [ -n "$PREVIOUS" ] && [ "$PREVIOUS" != "$IMAGE" ]; then
  echo "Retour à la version précédente : $PREVIOUS"
  sed -i "s#^APP_IMAGE=.*#APP_IMAGE=$PREVIOUS#;s#^APP_VERSION=.*#APP_VERSION=${PREVIOUS##*:}#" .env
  docker compose up -d app
fi
exit 1
