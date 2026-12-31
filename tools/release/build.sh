#!/usr/bin/env bash
# Builds the files of a GitHub Release into dist/:
#
#   tools/release/build.sh v1.2.3
#
# The names hold no version, so that releases/latest/download/<name> works.
set -euo pipefail

version=$1
cd "$(dirname "$0")/../.."
root=$PWD
out=$root/dist
mkdir -p "$out"
find "$out" -mindepth 1 -delete

pnpm --filter @hotaru/web build --mode server
tools/release/embed-web.sh apps/web/dist

for target in linux/amd64 linux/arm64 darwin/amd64 darwin/arm64 windows/amd64; do
  os=${target%/*}
  arch=${target#*/}
  name=hotaru_${os}_${arch}
  binary=hotaru
  if [ "$os" = windows ]; then
    binary=hotaru.exe
  fi
  mkdir "$out/$name"
  CGO_ENABLED=0 GOOS=$os GOARCH=$arch go -C apps/server build -trimpath -tags webui \
    -ldflags="-s -w -X main.version=$version" -o "$out/$name/$binary" ./cmd/hotaru-server
  cp LICENSE "$out/$name/"
  cp apps/server/cmd/hotaru-server/dist/licenses-server.txt "$out/$name/"
  cp apps/web/dist/licenses-web.md "$out/$name/"
  if [ "$os" = windows ]; then
    (cd "$out/$name" && zip -q "../$name.zip" ./*)
  else
    tar -C "$out/$name" -czf "$out/$name.tar.gz" .
  fi
done

cd "$out"
sha256sum ./*.tar.gz ./*.zip | sed 's# \./# #' >checksums.txt
