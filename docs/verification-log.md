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
| V2 | Realm can call `CreatePool` / `position.Mint`; realm cannot wrap GNOT | ✅ **GO — proven on Onyx 2026-12-10 08:53 UTC+7** (see Graduation below) |
| V14 | Realm can call GnoSwap router exact-out for 100 GNS | ✅ proven in the same graduation tx: 100 GNS cost 25.037105 WUGNOT (live quote) |
| V11 | Adena `DoContract` bundles several `MsgCall` and each passes `AssertOriginCall` | ✅ **proven on Onyx 2026-12-10 00:51 UTC+7**: one signature `wugnot.Deposit(1 GNOT) + wugnot.Approve + launchpad.LaunchToken(CAT, 200 bps, dev buy 1 GNOT)`, tx `ed11c36aeb08fe5add05b23478ca7a014be967546b3c7f2722d3cdf7a0631d2b`, gas used 39,215,685; creator received 14,546,361.44 CAT exactly as computed by `curve.ts`; on-chain score VERIFIED 96/100 |

## Checked while building this repo (2026-12-09, ~22:30–23:00)

| Claim | How | Result |
|---|---|---|
| APIs used match `gnolang/gno` branch `chain/mainnet` (commit `a3eb40f`, 2026-12-03) | Read source: `grc20.NewToken(name, symbol, decimals, seqid.ID, rlm realm)`, `PrivateLedger.Mint/Burn`, `grc20reg.Register(cur, token, slug)` keyed by `realmPath.symbol`, `wugnot.Deposit` with `runtime.AssertOriginCall()`, `wugnot.Transfer/Approve/TransferFrom(cur realm, …)`, `p/onbloc/uint256/v0`, `testing.SetRealm/NewUserRealm/SkipHeights` (5 s per test block) | ✅ |
| Realm address = bech32(`g`, sha256(`"pkgPath:" + path`)[:20]) | `gnovm/pkg/gnolang/misc.go`; reproduced `gno.land/r/gnoland/wugnot` → `g15vj5q08amlvyd0nx6zjgcvwq2d0gt9fcchrvum` (matches the wugnot filetest); unit test in `web/src/lib/lib.test.ts` | ✅ |
| Curve parameters (mainnet-v1, demo-v1) | `scripts/curve.py`; same integers checked in `curve_test.gno` and `lib.test.ts` | ✅ (see note) |
| `gno test` of every package | GitHub Actions run 48348084947 (2026-12-09 23:22): 8/8 packages ok, 35 unit tests + `z1_flow_filetest` (25 checks) + `z1_registry_filetest` (7 checks) pass | ✅ |
| Filetest lessons | `testing.SetRealm` only affects the calling frame; `wugnot.Deposit` must be called directly from `main` (test origin-call rule); `avl.Tree.Get` returns one value on `chain/mainnet` | ✅ |
| Web deployed | Vercel production `https://tapster-three.vercel.app` (public, fetched 2026-12-09) | ✅ |

**Note on α.** Recomputing spec 8.1b gives α = 79.3130114 % (793,130,114 tokens sold, 206,869,886 for LP). The spec table shows 793,130,484 / 206,869,516 — a 370-token (0.00005 %) difference, most likely rounding of `q` in the original script. All displayed values (FDV 72,069 → 1,059,112 GNOT, R ≈ 219,124 GNOT, demo R = 200 GNOT, graduation split 2.02 / 22.64 / 177.36 GNOT, ≈183.48 M paired / ≈23.39 M burned) match the spec to the shown precision.

## Deployment on Onyx (2026-12-10, UTC+7)

All 8 packages deployed with the web Deploy page (Adena `/vm.m_addpkg`, one signature each) by `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`. First package tx `8102c33fa7a5911a1998101dbd548d9e5c479cc643bd2bb66f6f6e82689ef8a1` (block 1,739,372, gas used 14,360,149). Each package went `inert` → `live` within ~1–3 minutes. Total cost of the 8 deployments ≈ 11 GNOT (mostly storage deposit). Browser → Onyx RPC works (CORS allowed); the web scanner reads live packages.

## Graduation to GnoSwap — GO (2026-12-10, UTC+7)

`launchpad/v2` (= v1 + `Graduate`, `CollectLPFees`) live at block 1,739,755.

1. **Launch + fill in one signature** (08:52): `wugnot.Deposit(205 GNOT) + wugnot.Approve + v2.LaunchToken("Tapster X", "TAPX", 0 bps, dev buy 205 GNOT, demo-v1)`, tx `f0203f8f…`. The buy was capped at the end of the curve: sold = 793,130,114,416,843 (α·S), bonding fund R = **200.000000 GNOT**, fee pot = **2.020203 GNOT**, status `full`.
2. **`Graduate("TAPX", 0)`** (08:53), tx `8b1f1db2…`, block **1,747,176**, gas used 292,969,552, one atomic transaction:
   - router exact-out → 100 GNS for **25.037105 WUGNOT**;
   - `pool.CreatePool` at the final curve price — pool sqrtPriceX96 on chain = **77896919736967632921538912**, exactly `FinalSqrtPriceX96(demo-v1)` (unit test value);
   - `position.Mint` full range, position **#19**, owner (`gnft.OwnerOf`) = the v2 realm `g1upf29tpf2c6fvtmah3m4m6y7jj052crxama049`; pool liquidity 180,007,703,744;
   - Pool-fee split recorded on chain: from fee pot **2.020203**, from bonding fund **23.016902**, WUGNOT into LP **176.983098**, LP tokens paired **183,083,999.40**, burned (never minted) **23,785,886.19**;
   - tax locked automatically; status `graduated`.
   These match spec 8.1d (≈177 GNOT into LP, ≈183 M paired, ≈23–24 M burned); the small difference comes from the live GNS price (25.04 vs 24.66 GNOT).

## Scanner + registry + consumer (2026-12-10 09:08–09:13 UTC+7)

- Deployed sample realms `samples/cleancoin` and `samples/mooncat` (live).
- Web scanner on live chain: mooncat → HONEYPOT 0 with evidence `SetSellTax()` l.46, `BlacklistWallet()` l.52, `Mint()` l.40, `sellTax = 99`; $TAPX → ✓ 85 and $CAT → ✓ 96, rebuilt from each realm's `ScoreInput()` and cross-checked against its on-chain `Score()`.
- `RecordAttestation` signed by the scanner wallet for $TAPX (tx `e99e358d…`), $CAT and mooncat (tx `82a32813…`).
- `consumer` realm (imports the registry) renders: $TAPX ✅ 85, $CAT ✅ 96, mooncat ⛔ HONEYPOT, cleancoin ⚪ not scanned.
- Bug found and fixed while doing this: the source analyzer flagged `launchpad.Graduate` (LP mint) as "unlimited mint"; Tapster tokens now use on-chain inputs only.

## How things were checked

- The build sandbox cannot reach the Onyx RPC, so on-chain checks were done from the browser (the Onyx RPC allows CORS) and every transaction was signed by the project wallet in Adena.
- `gno test` runs in GitHub Actions against `gnolang/gno` and GnoSwap `chain/mainnet`: run 48495674055 (2026-12-10), 12/12 packages ok, 55 tests including 4 filetests.
- Earlier counts in this log ("8/8 packages", "35 unit tests") are from the 2026-12-09 run, before launchpad v2/v3 and the sample realms were added.

## Web launch end to end (10/12/2026)

- Agent request: "tạo token Tap Extra, ký hiệu TAPX, thuế 1%". The agent found `Exists("TAPX") == true` on Onyx and switched the symbol to `TAPX2`.
- One Adena signature: `wugnot.Deposit` 1 GNOT → `wugnot.Approve(launchpad v2)` → `LaunchToken("Tap Extra", "TAPX2", …, 100, 1000000, true)`.
- On chain after the transaction (`GetInfo("TAPX2")`): creator `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`, curve `demo-v1`, creator tax 100 bps, dev buy 14,694,270.338562 tokens (matches the UI quote of ≈ 14,694,270), 980,000 uwugnot in the bonding fund (1 GNOT minus 1% platform fee and 1% creator tax), 1 holder.
- `Score("TAPX2")`: 96/100 VERIFIED; the web scanner shows the same.

## launchpad v3 live (10/12/2026)

- Deployed from the web Deploy page with one Adena signature, tx `e674a5a5e9e602269316868c3296bd589f62bef6fec116a660231ddb064a9985`; live about 2 minutes later (`Count()` → 0).
- The web app now launches on v3 (`VITE_TAPSTER_LAUNCHPAD`); $TAPX, $TAPX2 (v2) and $CAT (v1) stay on their versions and are still shown as live tokens.

## First launch on launchpad v3 (10/12/2026 16:12–16:13 UTC+7)

- Request typed in the agent box: "a moon cat token called Moon Cat, symbol MCAT, 2% tax, website https://tapster-three.vercel.app". Reply: "MCAT is free on Onyx"; form filled with name, symbol, 2% tax and the website.
- One Adena signature: `wugnot.Deposit` 1 GNOT → `wugnot.Approve(launchpad v3)` → `v3.LaunchToken("Moon Cat", "MCAT", "", "", "", "https://tapster-three.vercel.app", 200, 1000000, true)`.
- On chain (`GetInfo("MCAT")`): curve `demo-v1`, creator tax 200 bps, first buy 14,546,361.441218 MCAT (same as $CAT with the same tax and buy), 970,000 uwugnot in the bonding fund (1 GNOT minus 1% platform fee and 2% creator tax), 1 holder.
- `Score("MCAT")` on v3: **100/100 VERIFIED** (the website link earns the 4 metadata points that $TAPX2 did not have).
- Time from typing the request to the confirmed launch, wallet already connected: about 1 minute (message timestamps).

## tokenmeta/v1 submitted (13/12/2026 04:42 UTC+7)

- Deployed from the web Deploy page (d28 preview) with one Adena signature from `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`: `addpkg gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1`, tx `e7f53f012238495d4298c831a516039ccc0d16478f39e995bc5447197c1ec5a7`, block 1,815,468, success, gas used 16,592,388 (indexer).
- Right after: `vm/qfile` answers "package … is not available", i.e. parked by Onyx's "inert" policy until the gpao oracle enables it. gpas.onyx.testnets.gno.land reported "degraded" (last checker pass 2026-12-12T05:11:28Z) and did not know the package yet.
- `VITE_TAPSTER_TOKENMETA` stays unset until the realm answers, so launches do not include a `SetMeta` call that would fail.

## D28/D29 end to end on the d28 preview (13/12/2026 04:52–04:59 UTC+7)

Wallet `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`, Adena on `onyx-1`, preview `tapster-1uqmyub72-nguyenkhangphs-projects.vercel.app`. Every transaction was signed by Khang in Adena.

- **Launch from the Pro form with an uploaded picture.** A 800×600 PNG was cropped in the browser to 512×512 WebP and stored by `/api/upload-image` on Vercel Blob as `tokens/a2d823b0d59ac019fceaea012ac9222fadf57dc60a109f6d1ff50416cba3c31d.webp`. The website was typed as `tapster-three.vercel.app` and normalized to `https://tapster-three.vercel.app`. One signature: `wugnot.Deposit` 1 GNOT → `wugnot.Approve` → `v3.LaunchToken("Tapster Pint", "PINT", <blob url>, "", "", "https://tapster-three.vercel.app", 200, 1000000, true)`, tx `8b4db1bd4931712f41de3287b7659c866828e806466127d8fa83fe7c28cc462d`, block 1,815,681. No `SetMeta` call: tokenmeta/v1 is not enabled yet.
- On chain (`GetInfo("PINT")`): name, image URL (with the SHA-256 in its name) and website as sent, creator tax 200 bps, first buy 14,546,361.441218 PINT, bonding fund 0.97 GNOT, 1 holder. `Score("PINT")`: 100/100 VERIFIED. `/api/board` listed it within a minute, with its picture, at 0.48% of the 200 GNOT fund.
- **Buy from the token page.** Quote for 1 GNOT: ≈ 14,157,249 PINT. One signature (Deposit → Approve → `Buy("PINT", 1000000, min)` with a 1% floor), tx `b384643395ae108e8dd34e841efb2342fc004ccaf1a44b8f8133b1f77ff0884c`. Balance went from 14,546,361.441218 to 28,703,611.123626 PINT (+14,157,249.68); fund 1.94 GNOT, 2 trades.
- **Sell from the token page.** 7,078,625 PINT, quote ≈ 0.4736 WUGNOT. One signature (`Sell("PINT", 7078625000000, min)` → `wugnot.Withdraw(min)`), tx `c6ee524774188c03b29bec2cb33e27a1528083824576121e80136834bd075cac`. Balance 21,624,986.123626 PINT (−7,078,625 exactly), fund 1.451735 GNOT, fee pot 0.024882 GNOT, 3 trades; the wallet's GNOT went back up by the unwrapped amount less gas.
- Found while testing and fixed in the same session: balances on the token page were read again before the transaction was in a block, and `/api/board?token=` kept trades for 45 s; it now re-reads after the next blocks and caches the token page for 5 s.

## tokenmeta/v1 enabled (14/12/2026)

- Onyx GPAS resumed reviews on Monday 14/12 (announced by the Gnome Tavern team). By 23:13 UTC+7 `https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1` renders "Tapster token profiles"; the package from tx `e7f53f01…` (block 1,815,468) is live, no redeploy was needed.
- `VITE_TAPSTER_TOKENMETA` set for the d28 preview only; launches there now end with `tokenmeta.SetMeta(symbol, description, imageSHA256)` in the same signature. Production waits for one signed test launch.

## First launch with tokenmeta SetMeta, d28 preview (14/12/2026)

Wallet `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`, Adena on `onyx-1`, preview `tapster-qhmplwhbs-nguyenkhangphs-projects.vercel.app` (commit 43a7718). Signed by Khang in Adena.

- Pro form, uploaded 900×900 PNG cropped in the browser to 512×512 WebP and stored as `tokens/56fb1467e689f29e2d875f4ee94e00604563ef52438468478b4e3b38c08a694f.webp`. One signature, four calls: `wugnot.Deposit` 1 GNOT → `wugnot.Approve` → `v3.LaunchToken("Tapster Foam", "FOAM", <blob url>, "", "", "", 200, 1000000, true)` → `tokenmeta/v1.SetMeta("FOAM", <description>, "56fb1467…694f")`.
- Tx `55126779849e469836445e59c643f31c04a76059c721537a0d702a49a0f1a84f`, block 1,858,454, no error, gas used 57,458,837.
- On chain: `tokenmeta.Description("FOAM")` = "First Tapster token with its description and image hash stored on chain by tokenmeta v1"; `tokenmeta.ImageSHA256("FOAM")` = `56fb1467e689f29e2d875f4ee94e00604563ef52438468478b4e3b38c08a694f`, the same hash as in the image URL from `v3.GetInfo("FOAM")`.
- Production: `VITE_TAPSTER_TOKENMETA` set for production on 14/12 after this test; main deployed at `e876e0a`. On tapster-three.vercel.app the Pro form now shows "One Adena signature: 4 calls (Deposit → Approve → LaunchToken → SetMeta)", and the board lists $FOAM with its image (0.48% of the 200 GNOT fund).

## Mainnet deployment (gnoland-1)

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
