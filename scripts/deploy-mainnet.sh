#!/usr/bin/env bash
# Deploy Tapster to Gno.land mainnet (gnoland-1) from deploy/mainnet/.
#
#   ./scripts/deploy-mainnet.sh <gnokey-key-name>            # simulate only: nothing is sent, no GNOT spent
#   BROADCAST=1 ./scripts/deploy-mainnet.sh <gnokey-key-name> # really deploy, one package at a time
#
# The key must be the one that deployed Tapster on Onyx: g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj
# (the code in deploy/mainnet is built for that namespace). You sign on your own machine;
# this script never sees or stores a key, password or mnemonic.
#
# Costs on gnoland-1 (checked 16/12/2026): gas price 1 ugnot per 1000 gas, storage deposit
# 100 ugnot per byte. Measured on a local chain/mainnet node (CI dry run): 150,506 bytes =
# 15.05 GNOT deposit, max 93.4M gas per package. -max-deposit caps each package (25 GNOT in
# total), so a surprise cannot drain the wallet: the transaction is refused instead.
# Expected spend about 18.3 GNOT (deposit + 3.2 GNOT gas fees).
#
# Order matters (/p before /r, each after what it imports). Already-deployed packages are
# skipped, so the script can be re-run after a failure.
set -euo pipefail

KEY="${1:?usage: deploy-mainnet.sh <gnokey-key-name>}"
ADDR="g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj"
CHAIN_ID="gnoland-1"
REMOTE="${REMOTE:-https://rpc.gno.land:443}"
GAS_WANTED="${GAS_WANTED:-200000000}"   # 200M; launchpad v3 deployed on Onyx with this
GAS_FEE="${GAS_FEE:-400000ugnot}"       # 2x the minimum for 200M gas at 1 ugnot / 1000 gas
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# path (relative to gno.land/<kind>/<addr>/) and -max-deposit in ugnot
PKGS=(
  "p tapster/curve/v0        3200000"
  "p tapster/fees/v0          900000"
  "p tapster/taxpolicy/v0    1050000"
  "p tapster/antisnipe/v0     200000"
  "p tapster/score/v0         650000"
  "r tapster/registry/v1     3700000"
  "r tapster/launchpad/v3   12300000"
  "r tapster/tokenmeta/v1    3000000"
)

exists() { # true when the package already has files on chain
  gnokey query vm/qfile -data "$1" -remote "$REMOTE" 2>/dev/null | grep -q '\.gno'
}

MODE="-broadcast -simulate only"   # dry run on the real chain: prints GAS USED and STORAGE DELTA, sends nothing
[ "${BROADCAST:-}" = "1" ] && MODE="-broadcast"   # gnokey still simulates first and stops on an error
echo "Mode: ${MODE}  chain: ${CHAIN_ID}  remote: ${REMOTE}"

for line in "${PKGS[@]}"; do
  read -r kind sub maxdep <<<"$line"
  pkgpath="gno.land/${kind}/${ADDR}/${sub}"
  dir="${ROOT}/deploy/mainnet/${pkgpath}"
  [ -f "${dir}/gnomod.toml" ] || { echo "missing ${dir}: run python3 scripts/build-mainnet.py"; exit 1; }
  if exists "$pkgpath"; then echo "== ${pkgpath}: already on chain, skipped"; continue; fi
  echo "== addpkg ${pkgpath} (max deposit ${maxdep}ugnot)"
  # shellcheck disable=SC2086
  gnokey maketx addpkg -pkgdir "$dir" -pkgpath "$pkgpath" \
    -gas-fee "$GAS_FEE" -gas-wanted "$GAS_WANTED" -max-deposit "${maxdep}ugnot" \
    $MODE -chainid "$CHAIN_ID" -remote "$REMOTE" "$KEY" || {
      [ "$MODE" = "-broadcast" ] && exit 1
      echo "   (simulation failed; expected for a package that imports one not deployed yet)"
    }
  if [ "$MODE" = "-broadcast" ]; then
    for _ in $(seq 1 30); do exists "$pkgpath" && break; sleep 4; done
    exists "$pkgpath" || { echo "${pkgpath} is not visible on chain yet; re-run the script in a minute."; exit 1; }
  fi
done

cat <<EOF

Done (${MODE}). Check on gnoweb:
  https://gno.land/r/${ADDR}/tapster/launchpad/v3
  https://gno.land/r/${ADDR}/tapster/registry/v1
  https://gno.land/r/${ADDR}/tapster/tokenmeta/v1
EOF
