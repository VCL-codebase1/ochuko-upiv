#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")"
exec 9>.deploy.lock
flock -n 9

image=${1:?Pass the image by digest}
if [[ ! "$image" =~ ^ghcr\.io/[a-z0-9._-]+/[a-z0-9._/-]+@sha256:[a-f0-9]{64}$ ]]; then
  echo 'An immutable ghcr.io image reference is required' >&2
  exit 1
fi

previous=
if [[ -f current-image ]]; then read -r previous < current-image; fi
export OCHUKO_API_IMAGE="$image"

# Migrations must remain compatible with the running image and its rollback candidate.
docker compose pull api edge
docker compose run --rm --no-deps migrate
if ! docker compose up -d --wait --wait-timeout 120 api edge; then
  if [[ -n "$previous" ]]; then
    OCHUKO_API_IMAGE="$previous" docker compose up -d --wait --wait-timeout 120 api edge
  fi
  exit 1
fi

printf '%s\n' "$image" > current-image.next
mv -f current-image.next current-image
