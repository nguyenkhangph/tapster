#!/usr/bin/env bash
# Deploy Tapster packages and realms to Onyx (onyx-1) under YOUR address namespace.
#
#   ./scripts/deploy.sh <gnokey-key-name> <g1address>
#
# Source code uses the placeholder namespace `gno.land/{p,r}/tapster/...`.
# This script copies each package to build/, rewrites the namespace to
# `gno.land/{p,r}/<g1address>/tapster/...` (address namespaces need no
# registration, spec 5.1) and submits with `gnokey maketx addpkg` in dependency
# order (/p before /r).
#
# Onyx uses the "inert" code-submission policy: packages are parked until the
# gpao oracle enables them. Check status on https://gpas.onyx.testnets.gno.land/
# A byte-identical resubmission is silently dropped: change at least one byte.
# You sign with your own key; nothing here stores keys.
set -euo pipefail

KEY="${1:?usage: deploy.sh <key-name> <g1address>}"
ADDR="${2:?usage: deploy.sh <key-name> <g1address>}"
CHAIN_ID="${CHAIN_ID:-onyx-1}"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
GAS_FEE="${GAS_FEE:-10000000ugnot}"
GAS_WANTED="${GAS_WANTED:-100000000}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUILD="$ROOT/build"
rm -rf "$BUILD" && mkdir -p "$BUILD"

PKGS=(
  p/tapster/curve/v0
  p/tapster/fees/v0
  p/tapster/taxpolicy/v0
  p/tapster/antisnipe/v0
  p/tapster/score/v0
  r/tapster/registry/v1
  r/tapster/launchpad/v1
  r/tapster/consumer
  r/tapster/launchpad/v2
  r/tapster/launchpad/v3
  r/tapster/tokenmeta/v1
  r/tapster/samples/cleancoin
  r/tapster/samples/mooncat
)

rewrite() {
  sed -e "s#gno.land/p/tapster/#gno.land/p/${ADDR}/tapster/#g" \
      -e "s#gno.land/r/tapster/#gno.land/r/${ADDR}/tapster/#g" \
      -e "s#g1tapsterdeployerplaceholder#${ADDR}#g" "$1"
}

# ONLY=r/tapster/tokenmeta/v1 deploys just that package (others are already live).
if [ -n "${ONLY:-}" ]; then PKGS=("$ONLY"); fi

for rel in "${PKGS[@]}"; do
  kind="${rel%%/*}"            # p or r
  sub="${rel#*/}"              # tapster/...
  dst="$BUILD/$kind/$ADDR/$sub"
  mkdir -p "$dst"
  for f in "$ROOT/gno/$rel"/*; do
    [ -f "$f" ] || continue
    case "$f" in *_test.gno) continue ;; esac
    rewrite "$f" > "$dst/$(basename "$f")"
  done
  pkgpath="gno.land/$kind/$ADDR/$sub"
  echo "==> addpkg $pkgpath"
  gnokey maketx addpkg \
    -pkgdir "$dst" -pkgpath "$pkgpath" \
    -gas-fee "$GAS_FEE" -gas-wanted "$GAS_WANTED" \
    -broadcast -chainid "$CHAIN_ID" -remote "$REMOTE" "$KEY"
done

cat <<EOF

Done. Set these for the web app (Vercel → Project → Environment Variables):
  VITE_TAPSTER_LAUNCHPAD=gno.land/r/${ADDR}/tapster/launchpad/v3
  VITE_TAPSTER_REGISTRY=gno.land/r/${ADDR}/tapster/registry/v1
  VITE_TAPSTER_TOKENMETA=gno.land/r/${ADDR}/tapster/tokenmeta/v1
EOF
