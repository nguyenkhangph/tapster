# 🍺 Tapster

Mainnet deployment link: https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
Mainnet realm or package path: gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3

**Create clean tokens on Gno.land. Check any token before you buy.**

Tapster is a launchpad that can only make clean tokens, plus a buyer-side checker that scores any Gno token from 0 to 100, labels dangerous ones **HONEYPOT** with the exact lines, and gives **✓ Tapster Verified** only to safe ones. Other realms can read the badge with one call (`IsVerified` / `Score`).

Built for the Gnome Tavern hackathon (Gno.land, DoraHacks).

**Web app:** https://tapster-three.vercel.app · **Mainnet demo (93 s):** https://youtu.be/5935tZS7piU · **Testnet demo (84 s):** https://youtu.be/_F90fXc3lOw · **CI:** [![gno](https://github.com/nguyenkhangph/tapster/actions/workflows/gno.yml/badge.svg)](https://github.com/nguyenkhangph/tapster/actions/workflows/gno.yml) [![mainnet dry run](https://github.com/nguyenkhangph/tapster/actions/workflows/mainnet-dryrun.yml/badge.svg)](https://github.com/nguyenkhangph/tapster/actions/workflows/mainnet-dryrun.yml) · 191 web tests · 62 gno tests

> **Live on Gno.land mainnet (gnoland-1) since 17 Dec 2026.** The Onyx testnet deployment stays available for trying the full create → buy → graduate flow with free testnet GNOT. A score is not investment advice.

> **The testnet sample curve (`demo-v1`): why it is small.** Mainnet uses `mainnet-v1`, so a mainnet token graduates only when buyers fill ≈ 219,124 GNOT; the full graduation is therefore proven on Onyx ([$TAPX graduation tx](https://gnoscope.com/tx/8b1f1db2f4d328d2ffd4eb8bbcebfd1f75a83e6d3c432003700602075a45001b?network=onyx), block 1,747,176).
>
> **Why the testnet sample is small.** **Testnet GNOT has no value**, and the Onyx faucet only gives a small amount, **at most 300 GNOT per request**. So the demo curve (`demo-v1`) is set **temporarily** at **200 GNOT**, so a token can **bond and graduate to GnoSwap early**, and anyone can try the whole create → buy → graduate flow (**two faucet claims are enough**). The 100 GNS pool-creation fee is still paid under **D27**: first from the curve's **1% trading-fee pot**, and any shortfall from the **bonding fund**. **The demo FDV and every USD figure in the demo are symbolic.** **`mainnet-v1` is the real design**: the curve fills at an **FDV of 1,059,112 GNOT** with a **bonding fund of about 219,124 GNOT**, which is about **USD 40–50k** at the current market price of GNOT (CoinGecko: 0.03776748 USD/GNOT, 9 Dec 2026 16:12 UTC+7, = USD 40,000), or about **USD 20–30k** if GNOT falls. **The GNOT amounts are fixed; the USD figures move with the GNOT price.** If the GNOT price changes a lot, Tapster can publish a new curve version (`curve/v1`); **tokens already created keep their parameters**.
>
> | | Testnet demo (`demo-v1`) | Mainnet (`mainnet-v1`) |
> |---|---|---|
> | Status | **Temporary**, to bond/graduate early | **Real design** |
> | Bonding fund when full | **200 GNOT** (≈ 2 faucet claims × 300 GNOT) | **≈ 219,124 GNOT** |
> | FDV when full | 966.68 GNOT (**symbolic**) | **1,059,112 GNOT** |
> | USD conversion | Symbolic (testnet GNOT has no value) | ≈ **USD 40–50k** at the current market price (0.038–0.047 USD/GNOT); ≈ **USD 20–30k** if GNOT falls (0.019–0.028 USD/GNOT) |

**Mainnet (gnoland-1), 18 Dec 2026:**

| Board with live stats | $TAPX: chart, buy and sell, registry ✓ 100/100 | Profile: launch, buy and sell with tx links |
|---|---|---|
| ![Mainnet board with live stats](docs/img/mainnet-board.jpg) | ![Mainnet $TAPX token page](docs/img/mainnet-tapx.jpg) | ![Mainnet profile activity](docs/img/mainnet-profile.jpg) |

**Onyx testnet:**

| HONEYPOT with the exact lines | ✓ Verified, scored on chain | Launch from one sentence |
|---|---|---|
| ![mooncat scanned as HONEYPOT](docs/img/scan-honeypot.jpg) | ![$TAPX scanned as Tapster Verified 85/100](docs/img/scan-verified.jpg) | ![The agent fills the launch form](docs/img/create-agent.jpg) |

**Status (2026-12-18).** **Mainnet (gnoland-1), live since 2026-12-17:** 8 packages under `gno.land/{p,r}/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/...`, enabled by mainnet GPAS: [launchpad/v3](https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3), [registry/v1](https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1), [tokenmeta/v1](https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/tokenmeta/v1). Cost 15.18 GNOT (15.05 storage deposit + 0.13 gas); transactions in [docs/MAINNET.md](docs/MAINNET.md). The web app runs on mainnet; launches there use the real `mainnet-v1` curve (launchpad/v3 refuses `demo-v1` on gnoland-1). First mainnet token: [$TAPX](https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3:token/TAPX), block 2,338,101; on-chain `Score("TAPX")` is 100/100 VERIFIED (95 at launch, 100 since the first buy spread the supply). The board shows it as "Basic · new" until the B03 maturity rule is met (≥ 10% fund, ≥ 5 holders, ≥ 10 trades, or graduated).

**Onyx testnet:** 13 packages and realms live on Onyx (`tokenmeta/v1`, the 13th, enabled by Onyx GPAS on 2026-12-14); `gno test` in CI passes for 13/13 packages (62 tests including 5 filetests, run 49957360286 on 2026-12-17) against `gnolang/gno` and GnoSwap `chain/mainnet`, plus 191 web tests. $TAPX **graduated to GnoSwap** on Onyx; $TAPX2, $MCAT and $PINT were **launched from the web UI** with one Adena signature each, $PINT with an uploaded picture, then bought and sold from its token page. A Pons-style **board** lists every Tapster token on Onyx. Evidence with transaction hashes: [docs/verification-log.md](docs/verification-log.md). Submission drafts: [docs/submission.md](docs/submission.md).

## For judges: 3-minute tour

1. **Mainnet board:** https://tapster-three.vercel.app/#/board. Every Tapster token on gnoland-1, read from the chain and the indexer.
2. **Mainnet $TAPX:** https://tapster-three.vercel.app/#/token/v3/TAPX. Market-cap chart from launch through each trade, the trades table, and the on-chain score.
3. **The launchpad on gnoweb:** https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3 ([$TAPX page](https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3:token/TAPX)).
4. **Transactions on mainnet** ([all in docs/MAINNET.md](docs/MAINNET.md)): deploy launchpad/v3 [`7274d2ef…`](https://gnoscan.io/transactions/details?txhash=7274d2ef5f17b5fc8e5b66219433976872950108368eb8c45677c41c51d5c295), create $TAPX [`3b5bf4e8…`](https://gnoscan.io/transactions/details?txhash=3b5bf4e8ece065388cf0408fea135cdc73b04dbf8c4f3724f10982e8dc9a8c3e), first buy [`1c4f54ca…`](https://gnoscan.io/transactions/details?txhash=1c4f54ca28d97e4b47f0ebe125ac5f872f05630e3994972e2995874b6637b83a), sell 1,000 TAPX [`d4a2eabb…`](https://gnoscan.io/transactions/details?txhash=d4a2eabb9b790796673d3e079f73005b12a6c417707782ba4590d9bf56a00af0), registry attestation [`c3b35109…`](https://gnoscan.io/transactions/details?txhash=c3b35109d40b9f83cfb046360c035dab0cb4adf67aa2b1d0bc17491b0df70334) (`IsVerified` = true).
5. **Check a honeypot:** https://tapster-three.vercel.app/#/scan/honeypot. HONEYPOT 0/100 with the exact lines (built-in sample; the live Onyx realm `samples/mooncat` is linked in the Onyx section and opens at `?net=onyx#/scan/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat`).
6. **Create from one sentence:** https://tapster-three.vercel.app/#/create. Type "a cat token called Moon Cat, symbol MCAT, 2% tax" and the form fills itself; "add a blacklist" is refused.
7. **Graduation proof (Onyx testnet):** https://tapster-three.vercel.app/?net=onyx#/token/v2/TAPX. $TAPX graduated to GnoSwap at block 1,747,176 ([tx `8b1f1db2…`](https://gnoscope.com/tx/8b1f1db2f4d328d2ffd4eb8bbcebfd1f75a83e6d3c432003700602075a45001b?network=onyx)). Mainnet uses the real `mainnet-v1` curve (full at ≈ 219,124 GNOT), which the 50 GNOT hackathon grant cannot fill, so graduation is proven on Onyx with the small testnet curve.
8. **Profile:** https://tapster-three.vercel.app/#/u/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj. Holdings, activity, launches and creator fees of one wallet.
9. **Videos:** mainnet demo (93 s) https://youtu.be/5935tZS7piU · testnet demo (84 s) https://youtu.be/_F90fXc3lOw

## Anti-rug guarantees (self-audited, no independent audit yet)

Each row cites the code that enforces it in `launchpad/v3` (the version live on mainnet) and its packages. See also [SECURITY.md](SECURITY.md).

| Guarantee | Enforced by | Can the creator bypass it? |
|---|---|---|
| Nobody can withdraw the bonding fund | No exported function moves the fund out: WUGNOT leaves only in `Sell` (to the seller, [`gno/r/tapster/launchpad/v3/launchpad.gno`](gno/r/tapster/launchpad/v3/launchpad.gno) l.297–327) and in `Graduate` (into the GnoSwap pool, [`gno/r/tapster/launchpad/v3/graduate.gno`](gno/r/tapster/launchpad/v3/graduate.gno) l.140) | No |
| No extra minting | The token is a `grc20.PrivateLedger` held by the realm (l.74); `Mint` is called only in `buy` (l.271) and in `Graduate` for the LP tokens actually paired (graduate.gno l.191) | No |
| No blacklist, no pause, no sell block | `Sell` checks only status, amount, slippage and the seller's balance (l.297–314); there is no blacklist or pause state | No |
| Creator tax ≤ 5%; increases wait 24 h; one change per day; lockable | `fees.ValidateCreatorBps` (`MaxCreatorBps = 500`); `taxpolicy.Request` (`IncreaseDelay`, `ChangeCooldown` = 24 h); `LockTaxForever` (l.359) | No (the rules live in the package, not in creator code) |
| Tax locked at graduation | `Graduate` calls `t.Tax.Lock` (graduate.gno l.208) | No |
| Anti-snipe: 99% fee for the first 2 blocks, never paid to the creator | `antisnipe.DefaultBlocks = 2`; `fees.Take` adds the creator share to `Snipe` (the excess is locked in `SnipeLocked`, l.78) | No |
| Liquidity locked at graduation | `position.Mint` to the realm itself (graduate.gno l.199); no function transfers the position or removes liquidity; unused LP tokens are never minted | No |
| Registry cannot be faked | `onlyScanner` (registry.gno l.69); the label is recomputed by `score.LabelFor`, critical ⇒ HONEYPOT 0 (l.98–121); attestations are pinned to a code hash (`IsVerifiedHash`, l.148); `Revoke` (l.123) | Only the scanner wallet writes |
| Clean symbols, names and links | `validSymbol`, `validName`, `validURL` (l.129–170), checked in `LaunchToken` (l.172) | No |

## Registry as a public good

Any realm can import the Tapster registry and gate on it: no permission, no fee, no API key. Attestations are written only by the scanner wallet and are pinned to a code hash, so a token whose code changes loses its badge (`IsVerifiedHash`).

```go
import "gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1"

// A listing realm refuses tokens that are not ✓ Tapster Verified.
func RequireVerified(pkgPath string) {
	if !registry.IsVerified(pkgPath) {
		panic("not ✓ Tapster Verified")
	}
}
```

Signatures in [`registry.gno`](gno/r/tapster/registry/v1/registry.gno): `IsVerified(pkgPath string) bool` (l.142), `IsVerifiedHash(pkgPath, codeHash string) bool` (l.148), `Score(pkgPath string) (int, string)` (l.154). Token keys are `<launchpad path>.<SYMBOL>`; `gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3.TAPX` is attested on mainnet (`IsVerified` = true, [tx c3b35109…](https://gnoscan.io/transactions/details?txhash=c3b35109d40b9f83cfb046360c035dab0cb4adf67aa2b1d0bc17491b0df70334)). A 40-line example importer is in [`gno/r/tapster/consumer`](gno/r/tapster/consumer) (deployed on Onyx).

## Verify it yourself (read-only)

Paste these into a terminal with `gnokey` installed; none of them needs a key.

```
gnokey query vm/qeval -data 'gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3.Score("TAPX")' -remote https://rpc.gno.land:443
gnokey query vm/qeval -data 'gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3.GetInfo("TAPX")' -remote https://rpc.gno.land:443
gnokey query vm/qeval -data 'gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1.IsVerified("gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3.TAPX")' -remote https://rpc.gno.land:443
gnokey query vm/qeval -data 'gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1.Scanner()' -remote https://rpc.gno.land:443
gnokey query vm/qrender -data 'gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3:token/TAPX' -remote https://rpc.gno.land:443
```

Expected: `Score` returns 100 and `VERIFIED`; `IsVerified` returns `(true bool)` (attested at block 2,349,969); `Scanner()` returns the deployer `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`.

---

## Live on Onyx (`onyx-1`)

12 packages deployed 2026-12-10 (UTC+7) by `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj` through the web app's Deploy page (Adena `/vm.m_addpkg`, one signature per package).

| Package | gnoweb |
|---|---|
| launchpad **v3** (= v2 + strict on-chain symbol, name and link checks; used by the web app) | [r/g1dcvhx3…/tapster/launchpad/v3](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3) |
| launchpad **v2** (factory + bonding + `Graduate`) | [r/g1dcvhx3…/tapster/launchpad/v2](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2) · graduated token [$TAPX](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX) |
| launchpad v1 (first deploy, no graduation) | [r/g1dcvhx3…/tapster/launchpad/v1](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v1) |
| registry (`IsVerified` / `Score`) | [r/g1dcvhx3…/tapster/registry/v1](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1) |
| sample tokens | [cleancoin](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/cleancoin) (clean, fixed supply) · [mooncat](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat) (**deliberately dangerous sample**) |
| consumer example | [r/g1dcvhx3…/tapster/consumer](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/consumer) |
| curve, fees, taxpolicy, antisnipe, score | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/{curve,fees,taxpolicy,antisnipe,score}/v0` |

## Demo data on Onyx (real, labelled)

| Token | How it was made | Scanner result | Registry (`IsVerified`) | Shown by `consumer` |
|---|---|---|---|---|
| **$TAPX** (launchpad v2) | launched + curve filled in one signature, then **graduated to GnoSwap** | ✓ 85/100 (on-chain score; −15 because the creator holds everything) | ✅ true | ✅ ✓ Tapster Verified (85/100) |
| **$MCAT** (launchpad v3) | launched from the web UI on v3: one sentence → form filled (symbol checked on chain) → one Adena signature; 2% tax, website link, 1 GNOT first buy | ✓ **100/100** | not recorded yet | — |
| **$PINT** (launchpad v3) | launched from the **Pro form** with an **uploaded picture** (cropped to 512×512, stored on Vercel Blob, SHA-256 in the URL); 2% tax, 1 GNOT first buy; then bought (1 GNOT) and sold (7.08M) from its token page | ✓ **100/100** | not recorded yet | — |
| **$TAPX2** (launchpad v2) | launched **from the web UI**: the agent saw `TAPX` was taken and proposed `TAPX2`; 1% tax, 1 GNOT first buy | ✓ 96/100 | not recorded yet | — |
| **$CAT** (launchpad v1) | first launch, 2% tax, 1 GNOT first buy | ✓ 96/100 | ✅ true | ✅ ✓ Tapster Verified (96/100) |
| **mooncat** (sample realm) | deliberately dangerous: owner mint, unbounded 99% sell tax to owner, blacklist | ⛔ HONEYPOT 0, pointing at `SetSellTax()` l.46, `BlacklistWallet()` l.52, `Mint()` l.40, `sellTax = 99` | false (HONEYPOT) | ⛔ HONEYPOT, do not buy |
| **cleancoin** (sample realm) | fixed supply, no owner powers, no pool | no critical issue; 40 points "not checked" (liquidity/holders unknown from source) | not recorded | ⚪ Not scanned by Tapster |

All of these tokens were made and traded by the project's own wallet. No other users yet (see [Retention](#retention-and-honest-numbers)).

The 70–79 **Basic pass** label has **no live token**, and that is by design: a Tapster token cannot score below 81 (the only rules it can miss are links, creator share and top-10 share, worth 19 points together), and a source-only scan of an outside token cannot exceed about 60 without pool and holder data. To show the label, the Check page has a **Basic-pass token (sample)**: clean code, LP locked, but the top 10 wallets hold 68% and the creator 14%. Its pool and holder figures are **sample data** and are marked as such; it scores 72/100.

## Onyx testnet walkthrough (60 s)

1. Open https://tapster-three.vercel.app/?net=onyx#/scan/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat (Onyx view) → **HONEYPOT 0/100** read from the live chain, with the exact lines.
2. On the Check page click **$TAPX (on GnoSwap)** and switch to **Pro** → ✓ 85/100 computed on chain, every rule and its points.
3. Open [$TAPX on gnoweb](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX) → graduated to GnoSwap, LP locked, pool-fee split on chain.
4. **Create a token** → type "a cat token called Moon Cat, symbol MCAT, 2% tax" → the form fills itself; type "add a blacklist" → refused.
5. **Board** → six tabs like Pons (market cap, volume, new, active, near graduation, live on GnoSwap), progress measured on the bonding fund; open $TAPX → the D27 graduation record, or $PINT → live buy/sell quotes.
6. **Bonding curve** → toggle `demo-v1` / `mainnet-v1` → see who pays the 100 GNS pool fee.
7. Code: [`launchpad/v2`](gno/r/tapster/launchpad/v2) (with [`graduate.gno`](gno/r/tapster/launchpad/v2/graduate.gno)) and the end-to-end filetest [`z1_flow_filetest.gno`](gno/r/tapster/launchpad/v2/filetests/z1_flow_filetest.gno).

## Newbie flow, timed

Measured on the live site on 2026-12-10, desktop Chrome, Onyx RPC from the browser:

| Step | Time |
|---|---|
| Paste a realm path → verdict (mooncat, HONEYPOT with lines) | **1.5 s** |
| One sentence → form filled by the agent, symbol checked on chain | **3.1 s** |
| Open Create → token live on chain ($TAPX2, first time, including connecting Adena) | **about 2 min** |
| Describe → token live on chain, wallet already connected ($MCAT on v3) | **about 1 min** |

## How Tapster compares

| | Tapster | Bonding-curve launchpads (pump.fun style) | EVM token scanners (Token Sniffer, Honeypot.is, GoPlus) | Gno realm code scanners for developers |
|---|---|---|---|---|
| Chain | Gno.land | Solana / EVM | EVM | Gno.land |
| Creates tokens | ✅ | ✅ | ❌ | ❌ |
| Honeypot impossible by construction | ✅ one audited template, no owner powers | depends on the platform | — | — |
| Buyer-side 0–100 score with a HONEYPOT label | ✅ | ❌ | ✅ | ❌ (developer findings) |
| Evidence as exact source lines | ✅ (Gno source is on chain) | — | partly (bytecode or verified source) | ✅ |
| Badge other contracts can read on chain | ✅ `IsVerified` / `Score` | ❌ | ❌ (off-chain API) | ❌ |
| Graduation to a DEX with locked LP | ✅ GnoSwap, LP owned by the realm, no withdraw | ✅ | — | — |
| Tax rules enforced in code (max 5%, rises wait 24h, lockable) | ✅ | usually no tax | — | — |

In the 232 hackathon builds listed on 2026-12-06 and the Gno ecosystem projects we looked at, we did not find a buyer-side token score with a HONEYPOT label and an on-chain badge.

## How it works

```
Newbie / Pro web ──(user signs in Adena: wrap + approve + call)──► r/tapster/launchpad/v3 (v2 for $TAPX)
      │                                                              factory + bonding curve (WUGNOT) + Graduate → GnoSwap
      │ read-only RPC (vm/qfile, vm/qeval)                            fees · tax policy · anti-snipe · Render
      ▼                                                                       │ uses
 scanner (rules in /p/tapster/score)  ──scanner address writes──► r/tapster/registry/v1 ◄── any realm: IsVerified / Score
                                                                              ▲
                                                               r/tapster/consumer (example importer)
 /p/tapster/{curve,fees,taxpolicy,antisnipe,score}  — reusable packages, no state, no funds
```

```mermaid
flowchart LR
  subgraph Web["Web app (Newbie / Pro)"]
    UI[Board · Token page · Create · Check · Profile]
    API["/api/board"]
  end
  UI -->|user signs| AD[Adena wallet]
  AD --> LP["r/tapster/launchpad/v3"]
  LP --> PK["p/tapster: curve · fees · taxpolicy · antisnipe"]
  LP -->|Graduate| GS["GnoSwap pool + position (owned by the realm)"]
  LP --> TM["r/tapster/tokenmeta/v1"]
  SC["Scanner (p/tapster/score)"] -->|scanner wallet writes| RG["r/tapster/registry/v1"]
  OR["Any other realm"] -->|IsVerified / Score| RG
  API --> RPC["Gno RPC (vm/qeval)"]
  API --> IDX["tx-indexer (GraphQL)"]
  UI -->|read-only| RPC
```

| Path | What |
|---|---|
| `gno/p/tapster/curve/v0` | Constant-product curve with virtual reserves (uint256), `mainnet-v1` / `demo-v1`, graduation funding split |
| `gno/p/tapster/fees/v0` | 1% platform + 0–5% creator (≤6%), 99% anti-snipe that never pays the creator |
| `gno/p/tapster/taxpolicy/v0` | Decrease now, increase after 24h, one change per day, public history, lock forever |
| `gno/p/tapster/antisnipe/v0` | Anti-snipe window in **blocks** (2 ≈ 7.6 s on Onyx) |
| `gno/p/tapster/score/v0` | Deterministic 100-point rules, HONEYPOT / BASIC / VERIFIED |
| `gno/r/tapster/launchpad/v1` | Factory + bonding Buy/Sell + tax + on-chain `Score(symbol)` + gnoweb `Render` with `<gno-form>` |
| `gno/r/tapster/launchpad/v2` | v1 + `Graduate` to GnoSwap + `CollectLPFees` |
| `gno/r/tapster/launchpad/v3` | v2 + strict on-chain symbol, name and link validation |
| `gno/r/tapster/registry/v1` | Attestations pinned to a code hash; `IsVerified`, `IsVerifiedHash`, `Score`, `Revoke` |
| `gno/r/tapster/consumer` | 40-line example of another realm using the badge |
| `gno/r/tapster/samples/*` | `cleancoin` (clean) and `mooncat` (**deliberately dangerous**) for the scanner |
| `web/` | Vite + React app (English, Newbie/Pro, mobile, three.js score glass) and `/api/agent` |
| `agent/` | gnomcp skill for Claude Code, Cursor and other MCP clients |
| `scripts/curve.py` | Reproduces every curve number |
| `scripts/deploy.sh` | Deploys everything under your `g1…` namespace in dependency order |

## Token rules

| | |
|---|---|
| Platform fee | 1% of every bonding buy/sell → per-token **fee pot** |
| Creator tax | 0–5% (bps 0–500, decimals allowed); total ≤ 6% |
| Tax changes | Decrease immediate; increase after 24h; max one change per 24h; public history |
| Tax lock | Creator button; automatic at graduation |
| Anti-snipe | 2 blocks: non-creator buys pay 99%; the excess is **locked forever**, never paid to the creator. The creator's first buy is inside the launch transaction |
| Transfers | **No fee.** Tokens are plain GRC20 (`p/nt/grc20/v0`) so GnoSwap can trade them. Fees and anti-snipe exist **only** in `Buy`/`Sell` |
| Symbol | `^[A-Z][A-Z0-9]{1,9}$`, unique, checked on chain (v3); name is plain text, links are plain http(s) |
| Never | Honeypot, sell block, blacklist, pause, clawback, set-balance, transfer tax, admin withdraw |

## The 100-point score

Any critical issue ⇒ **HONEYPOT, 0, never ✓**: buy/sell tax ≥ 50%, cannot sell or whitelist-only selling, owner raises tax without limit, blacklist/freeze, owner edits balances or takes tokens, unlimited owner mint, LP withdraw function.

Otherwise: owner 25 · liquidity 25 · tax 20 · holders 15 · code 15. **≥ 80 ✓ Tapster Verified**, **70–79 Basic pass**, < 70 no positive label. Full table: [`score.gno`](gno/p/tapster/score/v0/score.gno).

- Tapster tokens are scored **on-chain** from realm state (`launchpad.Score(symbol)`).
- The web scanner reads any package's source from the chain (gnoland-1, or Onyx on the testnet view) and applies the same rules. It is a static heuristic: liquidity and holder rules are marked **not checked** and earn no points, so source alone cannot reach ✓. Only the registry grants ✓.

## Bonding curve and graduation

Constant product with virtual reserves (pump.fun shape, q = 0.35292), priced in **WUGNOT** because a realm cannot wrap GNOT (`wugnot.Deposit` asserts an origin call); the wallet bundles `Deposit + Approve + call` in one signature.

| | `mainnet-v1` | `demo-v1` (testnet, **symbolic**) |
|---|---|---|
| Sold on curve / for LP | 79.313% / 20.687% | same |
| FDV start → full | 72,069 → 1,059,112 GNOT (≈ 2,722 → **40,000 USD** at 0.03776748 USD/GNOT, CoinGecko 2026-12-09 16:12 UTC+7) | 65.78 → 966.68 GNOT |
| Bonding fund when full (R) | 219,124 GNOT | **200 GNOT** |
| Gross to fill (tax 0% / 5%) | ≈ 221,337 / 233,110 GNOT | 202.02 / 212.77 GNOT |

> **Testnet sample curve: symbolic numbers.** The demo curve is full when the bonding fund holds 200 testnet GNOT. Two faucet requests (2 × 300 GNOT) are enough to fill it.

### Who pays the pool fee and LP costs?

When a token graduates, GnoSwap charges a 100 GNS pool-creation fee (on testnet and mainnet alike; read on-chain on Onyx), and adding liquidity also costs a swap fee, gas and storage deposit. Tapster pays these **first from the 1% trading fee the curve collected**; any **shortfall comes from the bonding fund**, so graduation can never get stuck. On `mainnet-v1` the 1% fee pot reaches about 2,213 GNOT against about 25–26 GNOT of cost, so the whole ≈219,124 GNOT bonding fund goes into liquidity. On the testnet `demo-v1` curve (**symbolic numbers**) the fund is only 200 GNOT, the fee pot about 2 GNOT, so about 23–24 GNOT comes from the bonding fund and about 176–177 GNOT goes into liquidity. The token page shows how much came from each.

| (cost 24.66 GNOT measured 2026-12-09) | `mainnet-v1` | `demo-v1` |
|---|---|---|
| Fee pot when full | ≈ 2,213.38 | ≈ 2.02 |
| From fee pot / from bonding fund | 24.66 / 0 | 2.02 / 22.64 |
| WUGNOT into LP | 219,124.32 (all) | 177.36 |
| LP tokens paired / burned | 206,869,886 / 0 (pool ≤ 0.02% above final price) | 183,475,326 / 23,394,559 |

Pool opens at the final curve price: only the tokens needed are paired, the rest of the LP allocation is burned, never sent to the creator. The 100 GNS cost changes with the GNS price, so graduation must read `router.DrySwapRoute` at execution time.

## What works today

| Feature | Evidence | State |
|---|---|---|
| Curve math, fees, tax policy, anti-snipe, score rules | `gno test` in CI (`.github/workflows/gno.yml`): 13/13 packages ok, 62 tests including 5 filetests, on `gnolang/gno` + GnoSwap `chain/mainnet` (run 49957360286, 2026-12-17) | ✅ code + tests |
| Launch, first buy in the same tx, anti-snipe, buy, sell, tax rules, fill curve, graduation preview, on-chain score, fund accounting | [`z1_flow_filetest.gno`](gno/r/tapster/launchpad/v2/filetests/z1_flow_filetest.gno) (v1, v2, v3) | ✅ code + filetest |
| Symbol `^[A-Z][A-Z0-9]{1,9}$`, plain-text names, plain links enforced on chain | `launchpad/v3` unit tests + filetest | ✅ live on Onyx (tx `e674a5a5…`) |
| Registry: scanner-only writes, HONEYPOT forced to 0, hash pin, revoke | [`z1_registry_filetest.gno`](gno/r/tapster/registry/v1/filetests/z1_registry_filetest.gno) | ✅ code + filetest |
| gnoweb pages (`Render`): list, token page, stats, registry | links above | ✅ live on Onyx |
| Web scanner (samples incl. a Basic-pass sample + any Onyx package + live tokens), share link, Newbie/Pro with "how to fix" hints per failed rule, mobile, 3D score glass (three.js, SVG fallback) | https://tapster-three.vercel.app, `web/`, 191 vitest tests | ✅ live |
| Board (`#/board`): v1 + v2 + v3 tokens, 6 Pons tabs, % of the bonding fund (not of tokens sold), Verified filter, list/grid, pins, trending; token page with stats, trades from the chain's tx-indexer (gnoland-1 on mainnet, Onyx on the testnet view), D27 graduation record, buy/sell box with live `QuoteBuy`/`QuoteSell` | `web/api/board.ts`, `web/src/lib/board.ts` + tests, `Board.tsx`, `TokenPage.tsx` | ✅ live: $PINT bought and sold from its page on 2026-12-13 |
| Image upload (no URL field): square crop 512×512 WebP in the browser, SHA-256, server checks MIME, magic bytes, size; byte-exact field rules shared with the chain; first-buy cap | `web/src/lib/image.ts`, `web/api/upload-image.ts`, `web/src/lib/tokenmeta.ts` + tests | ✅ live: $PINT launched with its picture |
| Create token flow, AI "describe it" filler that refuses unsafe requests and checks the symbol on chain, one Adena signature, gnokey commands | `web/src/components/Create.tsx`, `intent.ts` tests | ✅ live: $TAPX2 launched from the web UI on 2026-12-10, 96/100 |
| Deployment on Onyx | web Deploy page (`#/deploy`) or `scripts/deploy.sh` | ✅ 12 live |
| Graduation to GnoSwap (swap 100 GNS, CreatePool at final price, full-range LP owned by the realm, tax lock, pool-fee split) | [$TAPX on gnoweb](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX), tx `8b1f1db2…`, `graduate.gno` + `graduate_test.gno` | ✅ live on Onyx |
| Agent (web): LLM turns the request into JSON, fixed rules have the final word, on-chain symbol check, rate limit, rule-only fallback | `web/api/agent.ts`, `web/src/lib/agent.ts` + tests | ✅ live |
| Agent (MCP clients): gnomcp skill to scan realms and prepare launches; simulates only, the user signs | `agent/`, `.mcp.json` | ✅ written; not yet run end to end against gnomcp |
| Presale + KYC | — | ❌ not built |

## Known limitations

- **Live on mainnet since 17 Dec 2026; no independent audit yet** (self-audited). Use small amounts ([SECURITY.md](SECURITY.md)).
- **No outside users yet.** Every token above was made by the project wallet.
- **Source-only scans cap at about 60.** For tokens not made by Tapster, liquidity and holder rules (40 points) are marked "not checked", so only Tapster tokens or registry attestations reach ✓.
- **Heuristic scanner.** Pattern rules can be evaded by unusual code; reasons are public and versioned (`score-v0.1`).
- **Holder data** counts addresses that bought on the curve; plain transfers are not tracked, and at most 1,000 holders are scanned.
- **LP fees and the leftover fee pot** after graduation stay in the realm until the recipient is decided.
- **Older launchpads (v1, v2)** check symbols less strictly than v3; the web app and the agent always send valid symbols.
- **gnomcp skill** is written from gnomcp's documented tools and has not been run end to end yet.
- **Agent and image-upload rate limits** use Vercel KV when `KV_REST_API_URL`/`KV_REST_API_TOKEN` are set; without them they fall back to per-instance memory, which is only a brake. The LLM provider's and Vercel Blob's spending limits are the hard caps.
- **Token pictures live on Vercel Blob**, not on chain. The chain stores the image URL (launchpad v3) and its SHA-256 (`tokenmeta/v1`), so anyone can check that the picture was not swapped.
- **Board and token pages** take times, volume and trade history from the chain's tx-indexer (gnoland-1 on mainnet, Onyx on the testnet view). If it is slow, the Volume, New and Active tabs are disabled and the board retries; on-chain numbers still show.
- **The main Onyx RPC** sometimes hangs on queries; the web app and `/api/board` fail over to a backup RPC (12 s at most in total).
- **The ✓ waits for market evidence** (decided 2026-12-13, web layer, no redeploy): a token scoring 80+ on chain shows **Basic pass · new token** until its bonding fund is ≥ 10% with ≥ 5 holders and ≥ 10 trades, or it graduates. The on-chain score and the registry are unchanged, so a dApp calling `IsVerified` still sees the on-chain answer; doing the same check on chain needs a new launchpad version (not before the 17/12 freeze).

## Retention and honest numbers

- Today the only wallet that launched and traded is the project's own (`g1dcvhx…ycgwzj`). We report that as is.
- We do **not** create wallets, scripts or paid traffic to inflate holders, volume or launches. Every number in this README is read from chain or measured, with a date.
- How we count users: unique addresses in `LaunchToken`, `Buy` and `Sell` events on the Tapster realms, read from Onyx. Scans are anonymous and not counted as users.
- Testers are invited openly (Gno community channels), and their activity will be reported with the same method.

## Run it

```bash
# Gno tests (needs a gno CLI built from gnolang/gno chain/mainnet)
git clone -b chain/mainnet https://github.com/gnolang/gno && cd gno
go build -o /usr/local/bin/gno ./gnovm/cmd/gno
cp -r ../tapster/gno/p/tapster examples/gno.land/p/ && cp -r ../tapster/gno/r/tapster examples/gno.land/r/
cd examples && gno test -v ./gno.land/p/tapster/... ./gno.land/r/tapster/...

# Web
cd web && npm ci && npm test && npm run dev

# Curve numbers
python3 scripts/curve.py

# Deploy to Onyx under your address (you sign with your own key)
./scripts/deploy.sh mykey g1youraddress
```

## Agent: LLM translates, fixed rules decide

The "describe it" box on **Create a token** is an agent with a strict split of duties:

1. Tapster's fixed rules screen the user's words first (blacklist, sell block, pause, clawback, transfer tax, tax > 5% …).
2. An LLM (`/api/agent`, Vercel Function) translates the sentence into JSON parameters only: name, symbol, tax, links. It writes no code, signs nothing and holds no keys. The UI shows the model name the provider returned.
3. Tapster checks on Onyx whether the symbol is already taken (`Exists`) and proposes the first free variant (`TAPX` → `TAPX2`).
4. The fixed rules validate that JSON again and can refuse it (`web/src/lib/agent.ts`, unit-tested: an unsafe request is refused even if the LLM says "create").
5. The user reviews the form and signs in Adena. Replies follow the interface language.

No `ANTHROPIC_API_KEY`, or any LLM error ⇒ the agent falls back to the rule-based parser, so the demo never breaks. The UI says which path was used.

Configuration (Vercel → Project → Environment Variables, secrets never in the repo), one of:
- official Claude API: `ANTHROPIC_API_KEY`, optional `AGENT_MODEL` (default a small Claude model);
- any OpenAI-compatible endpoint: `LLM_BASE_URL` (…/v1), `LLM_API_KEY`, `LLM_MODEL`. A third-party relay cannot be verified to serve the model it names; the UI then says "via an OpenAI-compatible provider".

Abuse guard: 6 requests a minute and 40 a day per IP, 400 an hour per server instance; over the limit the browser falls back to the fixed rules. Requests are capped at 400 characters and 300 output tokens. The hard cap is a spending limit set at the LLM provider.

For coding agents (Claude Code, Cursor, …) the same flows run through gnomcp: see [agent/README.md](agent/README.md).

## Security

See [SECURITY.md](SECURITY.md) (self-audit, threat model, known limits). A score is not investment advice.

## Credits and third-party code

- [Gno.land](https://github.com/gnolang/gno): GnoVM, `p/nt/grc20`, `r/nt/grc20reg`, `r/gnoland/wugnot` (under their own licences).
- [GnoSwap](https://github.com/gnoswap-labs/gnoswap): pool, position and router realms used at graduation.
- `gno.land/p/onbloc/uint256` (Onbloc): 256-bit math for the curve.
- [Adena wallet](https://adena.app): signing in the browser.
- [gnomcp](https://github.com/gnoverse/gno-mcp) (Apache-2.0): MCP tools used by the `agent/` skill.
- [three.js](https://threejs.org) (MIT), [React](https://react.dev) (MIT), [Vite](https://vite.dev) (MIT), [Vitest](https://vitest.dev) (MIT).
- Fonts: Bricolage Grotesque and IBM Plex (SIL Open Font License) via Google Fonts.
- The curve shape follows the constant-product, virtual-reserve design popularised by pump.fun; no code was copied.
- The 3D glass and all illustrations are original (procedural, no external models).

## Roadmap

Mainnet (done, 17 Dec 2026) → independent audit → more curves/presets per version → invite testers → scanner writes attestations for popular tokens → **Tavern Stage**: live streams of launches and graduations → gnomcp agent run end to end → NFT (GRC721) template. Versioned paths (`/v1`, `/v2`, `/v3`): old tokens keep living on their version.

## Decisions still open

- Who receives LP trading fees after graduation (creator, platform or split).
- What happens to the 1% fee pot left after graduation.
- Whether direct token creation stays free after the hackathon (free today).
- Price tolerance when the GnoSwap pool already exists (2% today).

## License

MIT
