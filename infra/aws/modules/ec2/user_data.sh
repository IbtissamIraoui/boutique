#!/bin/bash
# Préparation du serveur au premier démarrage (Amazon Linux 2023).
set -euxo pipefail

until curl -s -o /dev/null --max-time 5 https://github.com; do sleep 5; done
dnf update -y
dnf install -y docker
systemctl enable --now docker
usermod -aG docker ec2-user

# Plugin Docker Compose v2.
mkdir -p /usr/local/lib/docker/cli-plugins
curl -fsSL "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-$(uname -m)" \
  -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose

# 2 Go de swap : un t3.micro n'a que 1 Go de mémoire pour Next.js et PostgreSQL.
if [ ! -f /swapfile ]; then
  dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Dossier de déploiement utilisé par Jenkins (US17).
install -d -o ec2-user -g ec2-user /home/ec2-user/boutique
