#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "$(id -u)" = 0 ]; then
  printf '%s\n' 'BLOCKED: use a non-root Cloud execution user; do not disable Chromium sandbox.' >&2
  exit 2
fi
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/artifacts/cloud/playwright}"
export PYTHON=python3
export SV_QA_CONTRACT_BASE=504cb79e85b1dbcaf562f9481477739561c350bd
npm run qa:ci
npm run package:check
npm run qa:live -- --plan
printf '%s\n' 'Automated verification completed. Authenticated LIVE and Chrome acceptance remain separate mandatory gates.'
