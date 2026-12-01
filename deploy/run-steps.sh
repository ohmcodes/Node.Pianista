#!/bin/sh
# Optional reference runner: executes every non-comment line of deploy/runtime-steps.txt, then hands over to the real command.
# Use it from your own container startup script, e.g.:   sh deploy/run-steps.sh node server.js
# If you already have your own script, just copy the lines from runtime-steps.txt into it instead.
set -e
cd "$(dirname "$0")/.."
grep -v '^[[:space:]]*#' deploy/runtime-steps.txt | grep -v '^[[:space:]]*$' | while IFS= read -r step; do
  echo "[pianista] $step"
  sh -c "$step"
done
[ "$#" -gt 0 ] && exec "$@"
