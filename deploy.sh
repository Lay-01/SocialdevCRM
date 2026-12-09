#!/usr/bin/env bash
# One-shot deploy/update script for the Oracle Cloud Always Free VM.
# Usage:
#   git clone https://github.com/Lay-01/SocialdevCRM.git /opt/socialdevcrm
#   cd /opt/socialdevcrm
#   cp .env.production.example .env.production   # then fill in real values
#   bash deploy.sh
# Re-running this script later updates the code (git pull) and redeploys.
set -euo pipefail

cd "$(dirname "$0")"

# Install Docker + Compose plugin if missing (Ubuntu/Debian)
if ! command -v docker >/dev/null 2>&1; then
  echo "[deploy] Installing Docker..."
  curl -fsSL https://get.docker.com | sh
fi

# Update code when run inside an existing clone
if [ -d .git ]; then
  echo "[deploy] Pulling latest code..."
  git pull --ff-only || true
fi

if [ ! -f .env.production ]; then
  echo "[deploy] ERROR: .env.production not found."
  echo "[deploy] Create it first:  cp .env.production.example .env.production"
  echo "[deploy] Then fill in the secret values copied from your local server/.env"
  exit 1
fi

echo "[deploy] Building and starting containers..."
# Export DOMAIN/ACME_EMAIL for Compose interpolation (values live in .env.production)
export DOMAIN="$(grep -E '^DOMAIN=' .env.production | cut -d= -f2- | tr -d '\r' || true)"
export ACME_EMAIL="$(grep -E '^ACME_EMAIL=' .env.production | cut -d= -f2- | tr -d '\r' || true)"
export DOMAIN="${DOMAIN:-:80}"
if docker compose version >/dev/null 2>&1; then
  docker compose up -d --build
  docker compose ps
else
  docker-compose up -d --build
  docker-compose ps
fi

echo "[deploy] Done. Health check:"
sleep 3
curl -s http://127.0.0.1:8080/api/health || true
echo
echo "[deploy] Logs: docker compose logs -f app"
