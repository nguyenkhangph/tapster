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
- launchpad v3 logic is unchanged. It refuses `demo-v1` on gnoland-1 (`curve.Validate`, D26), so mainnet launches use `mainnet-v1` (bonding fund full at ≈ 219,124 GNOT). The web app sends `demo=false` on a gnoland-1 build; Onyx keeps `demo-v1` (200 GNOT).

CI (`.github/workflows/mainnet-dryrun.yml`) checks that `deploy/mainnet` matches the generator,
deploys it to a local chain built from gnolang/gno `chain/mainnet` with GnoSwap `chain/mainnet`,
launches a token, and fails on any non-English Render page.

## Cost

Mainnet parameters read from rpc.gno.land on 16/12/2026: gas price 1 ugnot per 1000 gas, storage
deposit 100 ugnot per byte, block gas limit 3,000,000,000.

Measured by the CI dry run (`mainnet dry run`, run 49800055288 on 16/12/2026): the same files
deployed to a local chain built from gnolang/gno `chain/mainnet` with GnoSwap `chain/mainnet`.

| # | package | GAS USED | STORAGE DELTA | deposit at 100 ugnot/B | `-max-deposit` |
|---|---|---:|---:|---:|---:|
| 1 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/curve/v0` | 19,771,044 | 26,204 B | 2.62 GNOT | 3.20 GNOT |
| 2 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/fees/v0` | 6,599,386 | 7,433 B | 0.74 GNOT | 0.90 GNOT |
| 3 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/taxpolicy/v0` | 9,242,418 | 8,622 B | 0.86 GNOT | 1.05 GNOT |
| 4 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/antisnipe/v0` | 3,777,539 | 1,363 B | 0.14 GNOT | 0.20 GNOT |
| 5 | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/score/v0` | 10,163,206 | 5,124 B | 0.51 GNOT | 0.65 GNOT |
| 6 | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1` | 16,443,438 | 20,683 B | 2.07 GNOT | 3.70 GNOT |
| 7 | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3` | 93,420,797 | 58,332 B | 5.83 GNOT | 12.30 GNOT |
| 8 | `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1` | 46,460,239 | 22,745 B | 2.27 GNOT | 3.00 GNOT |
| | **total** | **205,878,067** | **150,506 B** | **15.05 GNOT** | **25.00 GNOT** |
| | LaunchToken (no first buy) | 17,936,296 | 13,852 B | 1.39 GNOT | |
| | SetMeta (description) | 15,741,299 | 1,762 B | 0.18 GNOT | |

The largest package (launchpad v3) used 93.4M gas, under the 200M each command allows.
Gas fees: the fee you set is charged, so 8 × 0.4 GNOT = 3.2 GNOT.

Wallet on 16/12/2026 19:30 (UTC+7): **50 GNOT** (`bank/balances` = `50000000ugnot`).
Expected spend about 18.3 GNOT (15.05 deposit + 3.2 gas), hard cap 28.2 GNOT (deposit 25 + gas 3.2). The deposit is locked,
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

A launch with no first buy (tax 2%, demo curve). Measured in the dry run: 17.9M gas and 13,852 B
(1.39 GNOT deposit); the deposit is capped at 3 GNOT:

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

### Deployment record (gnoland-1)

Submitted on 2026-12-16 from the mainnet preview's Deploy page with Adena (wallet `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`, the
same key that deployed on Onyx), one `/vm.m_addpkg` per package. Every transaction succeeded.
Mainnet reviews new packages (GPAS, https://gpas.gno.land/) and enables them about an hour after
they pass; the storage deposit is taken when a package is enabled.

| package | block | time | tx hash | gas used |
|---|---:|---|---|---:|
| `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/curve/v0` | 2,328,171 | 2026-12-16 15:07:52 UTC | `ec02642ac793614e4cae4ef1c3c76f8bc2ad92038e152be97a8197396b4efee7` | 14,342,470 |
| `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/fees/v0` | 2,328,208 | 2026-12-16 15:10:14 UTC | `671fc0e38f9770a7c0fb173665b76f81d8fde3d62264ab0c7f3106313892d6d0` | 6,217,342 |
| `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/antisnipe/v0` | 2,328,214 | 2026-12-16 15:10:39 UTC | `23db2407c564d73bc45d12a32578c01cf673b1a021887929da77ffe9792298a1` | 3,985,551 |
| `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/score/v0` | 2,328,226 | 2026-12-16 15:11:27 UTC | `cd96fdc631551124e148ff101fadd6fff29b84273404802820eb38dc71f7a54a` | 9,710,028 |
| `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/taxpolicy/v0` | 2,328,228 | 2026-12-16 15:11:34 UTC | `a4962f981f25b7e6ac61d80b82a464a88776acdb028be5f43ca4769b34bf94dd` | 7,997,912 |
| `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1` | 2,328,231 | 2026-12-16 15:11:49 UTC | `8e69c1e276b2d64afbb6ede3a5a53df9c296c14ca3d916e7cbf5d6d7584640ad` | 12,231,582 |
| `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3` | 2,328,235 | 2026-12-16 15:12:03 UTC | `7274d2ef5f17b5fc8e5b66219433976872950108368eb8c45677c41c51d5c295` | 47,846,972 |
| `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1` | 2,328,269 | 2026-12-16 15:14:15 UTC | `9f27460e358f38c8a211a2a6636176f4e4589bbb6f9e0ece0f0b27d4417b9dff` | 16,628,374 |

Gas fees paid for the 8 transactions: 0.130860 GNOT (balance 50.000000 → 49.869140 GNOT).

### 7. DoraHacks (Gnome Tavern rules)

Add these two lines at the top of the build's Details before 18/12/2026 01:00 UTC:

```
Mainnet deployment link: https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
Mainnet realm or package path: gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
```

## First mainnet token

| Token | Block | Tx hash | Curve | Score |
|---|---|---|---|---|
| Tapster ($TAPX) | 2,338,101 | 3b5bf4e8ece065388cf0408fea135cdc73b04dbf8c4f3724f10982e8dc9a8c3e | mainnet-v1 | VERIFIED 95/100 at launch (100/100 after the first buy) |

First buy on mainnet, from the token page with Adena:

| Trade | Block | Tx hash | Paid | Received | Fees |
|---|---|---|---|---|---|
| Buy $TAPX | 2,338,272 | 1c4f54ca28d97e4b47f0ebe125ac5f872f05630e3994972e2995874b6637b83a | 1 GNOT | 13,459.099266 TAPX | 0.01 GNOT platform, 0.02 GNOT creator |

## Mainnet trades and attestation

| Action | Block | Tx hash | Result |
|---|---|---|---|
| Buy $TAPX | 2,338,272 | [1c4f54ca…b83a](https://gnoscan.io/transactions/details?txhash=1c4f54ca28d97e4b47f0ebe125ac5f872f05630e3994972e2995874b6637b83a) | 1 GNOT → 13,459.099266 TAPX |
| Sell $TAPX (+ wugnot.Withdraw, one Adena signature) | 2,350,340 | [d4a2eabb…0af0](https://gnoscan.io/transactions/details?txhash=d4a2eabb9b790796673d3e079f73005b12a6c417707782ba4590d9bf56a00af0) | 1,000 TAPX → 0.072071 GNOT gross, 0.06991 net (0.00072 platform, 0.001441 creator); 29,102,204 gas |
| RecordAttestation (registry/v1) | 2,349,969 | [c3b35109…0334](https://gnoscan.io/transactions/details?txhash=c3b35109d40b9f83cfb046360c035dab0cb4adf67aa2b1d0bc17491b0df70334) | `…/launchpad/v3.TAPX`, code hash `4e331e56…fdfc`, score 100, VERIFIED, rules `score-v0.1`; 4,686,410 gas. `IsVerified` = true, `Count()` = 1 |

Signed with Adena from the Check page ("Record on the registry"), by the scanner wallet (`Scanner()` = the deployer).

One Adena signature, two calls (LaunchToken, SetMeta), no first buy; 30,522,860 gas. An earlier attempt with `demo=true` was refused on chain with `curve: demo-v1 parameters are refused on mainnet`, which is why the web app now sends `demo=false` on gnoland-1.
