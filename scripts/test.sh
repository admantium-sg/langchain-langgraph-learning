#!/usr/bin/env bash
# The checks of the repository: lint, tests, build.
# The gate of the repository is the pipeline of GitHub Actions; this script is
# the same checks on the machine, and the pipeline runs it.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

npm run lint
npm test -- --run
npm run build
