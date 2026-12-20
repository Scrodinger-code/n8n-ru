#!/usr/bin/env bash
# Run only against a new, offline container. No host ports or production volumes.
set -euo pipefail
cd "$(dirname "$0")/.."
docker build -t n8n-ru-browser:test test
instance=$(docker run --detach --pull never --network none \
  -e N8N_DIAGNOSTICS_ENABLED=false -e N8N_VERSION_NOTIFICATIONS_ENABLED=false \
  -e N8N_SECURE_COOKIE=false -e N8N_TEMPLATES_ENABLED=false n8n-ru:3.6.8)
cleanup() {
  docker rm -fv "$instance" >/dev/null
}
trap cleanup EXIT
mkdir -p test/results
docker run --rm --init --shm-size=1g --network "container:$instance" \
  -v "$PWD/test/results:/tests/results" n8n-ru-browser:test
