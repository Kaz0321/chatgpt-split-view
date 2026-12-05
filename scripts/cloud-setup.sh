#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

node -e 'if (Number(process.versions.node.split(".")[0]) < 24) throw Error("Node 24+ required")'
command -v python3 >/dev/null
git cat-file -e '75e1a50c442d21d292dc46501f8ad2b3148ddef7^{commit}'

mkdir -p artifacts/cloud/tmp artifacts/cloud/npm-cache
export TMPDIR="$PWD/artifacts/cloud/tmp"
export npm_config_cache="$PWD/artifacts/cloud/npm-cache"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/artifacts/cloud/playwright}"
npm ci
npx --no-install playwright install chromium

if [[ "$(uname -s)" == Linux ]]; then
  browser="$(node -p 'require("@playwright/test").chromium.executablePath()')"
  dependencies="$(ldd "$browser")"
  if [[ "$dependencies" == *"not found"* ]]; then
    printf '%s\n' "$dependencies" >&2
    printf '%s\n' 'Install the missing system libraries using the environment package manager, then rerun setup.' >&2
    exit 1
  fi
fi

printf '%s\n' 'Setup finished. Run bash scripts/cloud-verify.sh as a non-root user with Chromium sandbox available.'
