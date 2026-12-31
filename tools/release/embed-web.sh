#!/usr/bin/env bash
# Puts a built web UI, and the licenses of the Go modules, where the server
# embeds them when it is built with -tags webui:
#
#   tools/release/embed-web.sh apps/web/dist
set -euo pipefail

web=$(realpath "$1")
cd "$(dirname "$0")/../../apps/server"
dist=cmd/hotaru-server/dist
mkdir -p "$dist"
find "$dist" -mindepth 1 -delete
cp -r "$web/." "$dist/"

{
  echo "The hotaru server is built with Go and the modules below."
  echo "The licenses of the web UI are in licenses-web.md. Of its libraries, elkjs is used"
  echo "under the EPL-2.0; its source code is at https://github.com/kieler/elkjs."
  printf '\n==== Go ====\n\n'
  cat "$(go env GOROOT)/LICENSE"
  modules=$(go list -deps -tags webui \
    -f '{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}}|{{.Dir}}{{end}}{{end}}' \
    ./cmd/hotaru-server | sort -u)
  while IFS='|' read -r name dir; do
    [ -n "$name" ] || continue
    files=$(find "$dir" -maxdepth 1 -type f \( -iname 'LICENSE*' -o -iname 'NOTICE*' -o -iname 'COPYING*' \) | sort)
    if [ -z "$files" ]; then
      echo "no license file in $name" >&2
      exit 1
    fi
    printf '\n==== %s ====\n\n' "$name"
    while IFS= read -r file; do
      cat "$file"
    done <<<"$files"
  done <<<"$modules"
} >"$dist/licenses-server.txt"
