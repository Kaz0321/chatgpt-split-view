#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'if(Number(process.versions.node.split(".")[0])<24)throw Error("Node 24+ required")'
command -v python3 >/dev/null
command -v git >/dev/null
mkdir -p artifacts/cloud/tmp artifacts/cloud/npm-cache
export TMPDIR="$PWD/artifacts/cloud/tmp"
export npm_config_cache="$PWD/artifacts/cloud/npm-cache"
npm ci
npx --no-install playwright install --with-deps chromium
git cat-file -e 75e1a50c442d21d292dc46501f8ad2b3148ddef7^{commit}
printf '%s\n' 'Setup finished. Run bash scripts/cloud-verify.sh as a non-root user with Chromium sandbox available.'
