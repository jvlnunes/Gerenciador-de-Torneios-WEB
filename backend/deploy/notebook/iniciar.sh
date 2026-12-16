#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077
if [[ ! -e .env ]]; then
  read -rp 'E-mail do administrador: ' email
  [[ $email =~ ^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]+$ ]] || exit 1
  senha=$(openssl rand -hex 20)
  banco=$(openssl rand -hex 32)
  jwt=$(openssl rand -hex 48)
  set -C
  cat > .env <<EOF
ADMIN_EMAIL=$email
ADMIN_PASSWORD=$senha
POSTGRES_PASSWORD=$banco
JWT_SECRET=$jwt
CORS_ORIGIN=https://volleyhub.web.app,https://localhost
EOF
  printf 'Guarde a senha inicial do administrador em local seguro: %s\n' "$senha"
fi
sudo docker compose config --quiet
sudo docker compose pull
sudo docker compose up -d --wait --wait-timeout 180
sudo docker compose ps
