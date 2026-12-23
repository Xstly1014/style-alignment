#!/usr/bin/env bash
set -euo pipefail
# Compatibility wrapper; the installer itself is cross-platform.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node "$SCRIPT_DIR/scripts/install.mjs" "$@"
