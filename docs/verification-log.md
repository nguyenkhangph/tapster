# Verification log

Every technical claim used by the code, with how it was checked. Times are UTC+7.

## From the project spec (checked 2026-12-09 by reading Onyx on-chain source; spec 13.3)

| # | Claim | Status |
|---|---|---|
| V3 | Storage deposit 100 ugnot/byte | ✅ read from `params/vm:p:storage_price` |
| V4 | Onyx block time ≈ 3.8 s ⇒ anti-snipe in blocks (2) | ✅ measured on 10,000 blocks |
| V6 | chain id `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`, `gno = "0.9"`, `cur realm` / `cross(cur)` syntax | ✅ |
| V7 | `gno.land/p/nt/grc20/v0`, `gno.land/r/nt/grc20reg/v0`, `gno.land/r/gnoland/wugnot` | ✅ |
| V10 | Onyx `code_submission_policy = "inert"` | ✅ |
| V2 | Realm can call `CreatePool` / `position.Mint`; realm cannot wrap GNOT | 🟡 read from source, **no transaction yet** |
| V14 | Realm can call GnoSwap router exact-out for 100 GNS (≈24.66 GNOT) | 🟡 read from source, **no transaction yet** |
| V11 | Adena `DoContract` bundles several `MsgCall` and each passes `AssertOriginCall` | ✅ **proven on Onyx 2026-12-10 00:51 UTC+7**: one signature `wugnot.Deposit(1 GNOT) + wugnot.Approve + launchpad.LaunchToken(CAT, 200 bps, dev buy 1 GNOT)`, tx `ed11c36aeb08fe5add05b23478ca7a014be967546b3c7f2722d3cdf7a0631d2b`, gas used 39,215,685; creator received 14,546,361.44 CAT exactly as computed by `curve.ts`; on-chain score VERIFIED 96/100 |

## Checked while building this repo (2026-12-09, ~22:30–23:00)

| Claim | How | Result |
|---|---|---|
| APIs used match `gnolang/gno` branch `chain/mainnet` (commit `a3eb40f`, 2026-12-03) | Read source: `grc20.NewToken(name, symbol, decimals, seqid.ID, rlm realm)`, `PrivateLedger.Mint/Burn`, `grc20reg.Register(cur, token, slug)` keyed by `realmPath.symbol`, `wugnot.Deposit` with `runtime.AssertOriginCall()`, `wugnot.Transfer/Approve/TransferFrom(cur realm, …)`, `p/onbloc/uint256/v0`, `testing.SetRealm/NewUserRealm/SkipHeights` (5 s per test block) | ✅ |
| Realm address = bech32(`g`, sha256(`"pkgPath:" + path`)[:20]) | `gnovm/pkg/gnolang/misc.go`; reproduced `gno.land/r/gnoland/wugnot` → `g15vj5q08amlvyd0nx6zjgcvwq2d0gt9fcchrvum` (matches the wugnot filetest); unit test in `web/src/lib/lib.test.ts` | ✅ |
| Curve parameters for D25/D26 | `scripts/curve.py`; same integers checked in `curve_test.gno` and `lib.test.ts` | ✅ (see note) |
| `gno test` of every package | GitHub Actions run 48348084947 (2026-12-09 23:22): 8/8 packages ok, 35 unit tests + `z1_flow_filetest` (25 checks) + `z1_registry_filetest` (7 checks) pass | ✅ |
| Filetest lessons | `testing.SetRealm` only affects the calling frame; `wugnot.Deposit` must be called directly from `main` (test origin-call rule); `avl.Tree.Get` returns one value on `chain/mainnet` | ✅ |
| Web deployed | Vercel production `https://tapster-three.vercel.app` (public, fetched 2026-12-09) | ✅ |

**Note on α.** Recomputing spec 8.1b gives α = 79.3130114 % (793,130,114 tokens sold, 206,869,886 for LP). The spec table shows 793,130,484 / 206,869,516 — a 370-token (0.00005 %) difference, most likely rounding of `q` in the original script. All displayed values (FDV 72,069 → 1,059,112 GNOT, R ≈ 219,124 GNOT, demo R = 200 GNOT, D27 split 2.02 / 22.64 / 177.36 GNOT, ≈183.48 M paired / ≈23.39 M burned) match the spec to the shown precision.

## Deployment on Onyx (2026-12-10, UTC+7)

All 8 packages deployed with the web Deploy page (Adena `/vm.m_addpkg`, one signature each) by `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`. First package tx `8102c33fa7a5911a1998101dbd548d9e5c479cc643bd2bb66f6f6e82689ef8a1` (block 1,739,372, gas used 14,360,149). Each package went `inert` → `live` within ~1–3 minutes. Total cost of the 8 deployments ≈ 11 GNOT (mostly storage deposit). Browser → Onyx RPC works (CORS allowed); the web scanner reads live packages.

## Not verified from this environment

- The build sandbox could not reach the Onyx RPC (proxy policy) or the Go module proxy, so: no transaction was sent, no package was deployed, and `gno test` did not run locally. `gno test` runs in CI instead.
- Browser access (CORS) of the Onyx RPC from the web app has not been tested yet.

## Day-1 spike still to do (spec 13.3, in order)

1. Deploy a minimal realm (change 1 byte if dropped).
2. One Adena signature: `wugnot.Deposit + wugnot.Approve + launchpad.Buy`.
3. Realm `wugnot.Approve(router)` + `router.ExactOutSingleSwapRoute` → exactly 100 GNS.
4. Realm `gns.Approve(pool)` + `pool.CreatePool` + `position.Mint` for a token registered in `grc20reg`.
5. Realm `position.CollectFee`.
6. Whole graduation in one transaction.
7. `CreatePool` when the pool already exists.
8. Time from `addpkg` to `live`.
