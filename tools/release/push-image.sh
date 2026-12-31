#!/usr/bin/env bash
# Builds the container image of a pushed tag and publishes it:
#
#   tools/release/push-image.sh v1.2.3
#
# "latest" and "1.2" move only if no newer version exists, so that running an
# old release again does not take them back.
set -euo pipefail

version=${1#v}
image=ghcr.io/tkwsa/hotaru
cd "$(dirname "$0")/../.."

released=$(git ls-remote --tags --refs origin 'v*' | sed 's#.*/v##' |
  grep -xE '[0-9]+\.[0-9]+\.[0-9]+' | sort -V)

tags=(-t "$image:$version")
minor=${version%.*}
if [ "$(grep "^${minor//./\\.}\\." <<<"$released" | tail -n 1)" = "$version" ]; then
  tags+=(-t "$image:$minor")
fi
if [ "$(tail -n 1 <<<"$released")" = "$version" ]; then
  tags+=(-t "$image:latest")
fi

docker buildx build --push --platform linux/amd64,linux/arm64 \
  --build-arg VERSION="v$version" "${tags[@]}" .
