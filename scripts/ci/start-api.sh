#!/usr/bin/env bash
set -euo pipefail
mkdir -p reports
DATABASE_URL=postgresql://ochuko_app:local_runtime_only@127.0.0.1:5433/ochuko_test \
  node apps/api/dist/main.js > reports/api.log 2>&1 &
api_pid=$!
echo "$api_pid" > reports/api.pid
for attempt in {1..30}; do
  if ! kill -0 "$api_pid" 2>/dev/null; then
    cat reports/api.log
    exit 1
  fi
  if [[ "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3000/v1/public/verify/ci-startup)" = 503 ]]; then
    exit 0
  fi
  echo "Waiting for API startup ($attempt/30)"
  sleep 1
done
echo 'API did not start within 30 seconds' >&2
exit 1
