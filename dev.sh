#!/usr/bin/env bash
# Amigo Secreto local stack on dedicated ports (avoids clashing with sibling apps).
# Frontend: http://localhost:5188
# Backend:  http://localhost:8088
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  jobs -p | xargs -r kill 2>/dev/null || true
}
trap cleanup EXIT INT TERM

cd "$ROOT/backend"
if [[ -d .venv ]]; then
  # shellcheck disable=SC1091
  source .venv/bin/activate
fi
if [[ ! -f .env ]]; then
  cp .env.example .env
fi
uvicorn app.main:app --reload --port 8088 &

cd "$ROOT/frontend"
if [[ ! -f .env ]]; then
  cp .env.example .env
fi
npm run dev -- --port 5188 --strictPort

wait
