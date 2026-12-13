#!/bin/sh
set -eu
umask 077
unset NODE_OPTIONS OTHERNET_ORIGIN OTHERNET_PLAYER_ORIGIN OTHERNET_PUBLIC
root=$(CDPATH='' cd -P "$(dirname "$0")" && pwd)
export OTHERNET_PORT=4497
export PATH="$root/runtime:$PATH"
if [ ! -x "$root/runtime/node" ]; then
  echo "Extract the full ZIP with executable permissions, then start Othernet again." >&2
  exit 1
fi
if [ "$#" -eq 0 ]; then
  exec "$root/runtime/node" "$root/app/server.mjs" --desktop --open
elif [ "$#" -eq 2 ] && [ "$1" = "--pair-codex" ]; then
  exec "$root/runtime/node" "$root/app/server.mjs" --pair-codex "$2" --desktop
else
  echo "Start Othernet without arguments, or use --pair-codex with the ID from Models." >&2
  exit 1
fi
