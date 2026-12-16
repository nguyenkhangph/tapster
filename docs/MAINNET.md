# Deploying Tapster to Gno.land mainnet (gnoland-1)

Nothing in this repo deploys by itself. You sign every transaction on your own machine
with the key that deployed Tapster on Onyx (`g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`). No key, password or mnemonic is
needed anywhere else.

## What goes on mainnet

`deploy/mainnet/` holds the exact code, made by `python3 scripts/build-mainnet.py` from `gno/`:

- the namespace is `gno.land/{p,r}/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/...` (address namespaces need no registration);
- Render pages and comments are English only (the testnet source in `gno/` is unchanged, so
  launchpad v3 on Onyx stays byte for byte as deployed);
- only what the app needs: 5 packages and 3 realms. No launchpad v1/v2 (no mainnet token uses
  them), no samples (mooncat is a deliberate honeypot), no consumer demo;
- launchpad v3 logic is unchanged. New tokens use the `demo-v1` curve, which fills at 200 GNOT.

CI (`.github/workflows/mainnet-dryrun.yml`) checks that `deploy/mainnet` matches the generator,
deploys it to a local chain built from gnolang/gno `chain/mainnet` with GnoSwap `chain/mainnet`,
launches a token, and fails on any non-English Render page.

## Cost

Mainnet parameters read from rpc.gno.land on 16/12/2026: gas price 1 ugnot per 1000 gas, storage
deposit 100 ugnot per byte, block gas limit 3,000,000,000.

Storage below is what the same packages use on Onyx today (`vm/qstorage`, same 100 ugnot/B price).
For realms it includes the state of the testnet tokens, so the mainnet deploy should lock less.

| # | package | storage on Onyx | deposit at that size | `-max-deposit` |
|---|---|---:|---:|---:|
| 1 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/curve/v0` | 26,226 B | 2.62 GNOT | 3.20 GNOT |
| 2 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/fees/v0` | 7,433 B | 0.74 GNOT | 0.90 GNOT |
| 3 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/taxpolicy/v0` | 8,622 B | 0.86 GNOT | 1.05 GNOT |
| 4 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/antisnipe/v0` | 1,363 B | 0.14 GNOT | 0.20 GNOT |
| 5 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/score/v0` | 5,124 B | 0.51 GNOT | 0.65 GNOT |
| 6 | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1` | 30,355 B | 3.04 GNOT | 3.70 GNOT |
| 7 | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3` | 102,270 B | 10.23 GNOT | 12.30 GNOT |
| 8 | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1` | 24,638 B | 2.46 GNOT | 3.00 GNOT |
| | **total** | **206,031 B** | **20.60 GNOT** | **25.00 GNOT** |

Gas fees: 8 × 0.4 GNOT = 3.2 GNOT at most (200M gas wanted at twice the minimum price).
Gas used per package is not measured yet on mainnet: the simulation in step 2 prints it.

Wallet on 16/12/2026 19:30 (UTC+7): **50 GNOT** (`bank/balances` = `50000000ugnot`).
Expected spend about 21 GNOT, hard cap 28.2 GNOT (deposit 25 + gas 3.2). The deposit is locked,
not burned: it comes back if the stored data is freed.

## Step by step

The key name below is `tapster`: use your own (`gnokey list` shows names and addresses; the
address must be `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`).

### 1. Check the balance

```
gnokey query bank/balances/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj -remote https://rpc.gno.land:443
```

### 2. Dry run on mainnet (sends nothing, spends nothing)

```
git checkout mainnet
./scripts/deploy-mainnet.sh tapster
```

This signs each transaction locally and asks the node to simulate it: `GAS USED` and
`STORAGE DELTA` are real mainnet numbers. Packages that import another Tapster package fail
in this mode because their dependency is not deployed yet; that is expected.

### 3. Deploy

Either the script (skips what is already on chain, waits for each package before the next):

```
BROADCAST=1 ./scripts/deploy-mainnet.sh tapster
```

or the same 8 commands by hand, from the repo root, in this order, waiting until each one
answers `OK!` before the next (one line each, works in bash and PowerShell):

```
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/curve/v0 -pkgpath gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/curve/v0 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 3200000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/fees/v0 -pkgpath gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/fees/v0 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 900000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/taxpolicy/v0 -pkgpath gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/taxpolicy/v0 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 1050000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/antisnipe/v0 -pkgpath gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/antisnipe/v0 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 200000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/score/v0 -pkgpath gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/score/v0 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 650000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1 -pkgpath gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 3700000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3 -pkgpath gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 12300000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
gnokey maketx addpkg -pkgdir deploy/mainnet/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1 -pkgpath gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1 -gas-fee 400000ugnot -gas-wanted 200000000 -max-deposit 3000000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
```

If one fails with "insufficient deposit" or out of gas, nothing was stored and only that
transaction's gas fee was spent: raise `-max-deposit` or `-gas-wanted` (and `-gas-fee` to at
least `gas-wanted / 1000` ugnot) and run the same line again.

### 4. Check

```
gnokey query vm/qfile -data gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3 -remote https://rpc.gno.land:443
gnokey query vm/qrender -data "gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3:" -remote https://rpc.gno.land:443
```

- https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
- https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1
- https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1

### 5. First mainnet token (optional, real GNOT)

A launch with no first buy (tax 2%, demo curve). Storage for one token is not measured; the
deposit is capped at 3 GNOT:

```
gnokey maketx call -pkgpath gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3 -func LaunchToken -args "Tapster" -args TAPS -args "" -args "" -args "" -args "https://tapster-three.vercel.app" -args 200 -args 0 -args true -gas-fee 200000ugnot -gas-wanted 100000000 -max-deposit 3000000ugnot -broadcast -chainid gnoland-1 -remote https://rpc.gno.land:443 tapster
```

Name, symbol and links are examples: pick your own. Links must be `https://`.

### 6. Web app on mainnet

The web reads the network from build variables (`web/src/lib/network.ts`). `web/.env.mainnet`
has the mainnet values; `npm run build:mainnet` builds with them. On Vercel, set these on the
project or environment that serves mainnet (the board API reads them at run time too):

| variable | value |
|---|---|
| `VITE_CHAIN_ID` | `gnoland-1` |
| `VITE_NETWORK_NAME` | `Gno.land` |
| `VITE_RPC`, `VITE_RPC_FALLBACK`, `VITE_GNOKEY_REMOTE` | `https://rpc.gno.land:443` |
| `VITE_GNOWEB` | `https://gno.land` |
| `VITE_TAPSTER_LAUNCHPAD` | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3` |
| `VITE_TAPSTER_REGISTRY` | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1` |
| `VITE_TAPSTER_TOKENMETA` | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1` |

On mainnet the app hides the faucet, the testnet token chips and the TESTNET tags, lists only
launchpad v3 on the board, and reads the indexer at `https://indexer.gno.land/graphql/query`
(override with `BOARD_INDEXER`). Unset `ONYX_RPC`/`ONYX_RPC_FALLBACK` are ignored on mainnet.

### 7. DoraHacks (Gnome Tavern rules)

Add these two lines at the top of the build's Details before 18/12/2026 01:00 UTC:

```
Mainnet deployment link: https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
Mainnet realm or package path: gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
```
