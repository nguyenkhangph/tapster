Mainnet deployment link: https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
Mainnet realm or package path: gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3

# Submission drafts (Gnome Tavern, DoraHacks)

Drafts only. Khang reviews, edits and submits them himself.

---

## 1. Tagline (≤ 100 characters)

Create clean tokens on Gno.land. Check any token before you buy.

## 2. Short description (DoraHacks "BUIDL" summary, ~120 words)

Tapster is a token launchpad on Gno.land that can only produce clean tokens, plus a buyer-side checker that scores any realm out of 100.

Every token comes from one verified template: fixed 1B supply, no blacklist, no sell block, no extra minting, creator tax capped at 5%, tax rises delayed 24 hours. Price follows a bonding curve; when it fills, the token graduates to GnoSwap by itself with liquidity locked for good. This already ran on Onyx: $TAPX graduated with 176.98 WUGNOT in a locked full-range position.

The checker reads source from the chain, flags HONEYPOT patterns with the exact lines, and a registry realm lets any dApp call `IsVerified` before listing a token. An AI agent fills the launch form from one sentence; fixed rules have the final word.

## 3. Long description

### Problem
On new chains, buyers cannot tell a fair token from a trap. Code scanners exist for developers, but a buyer sees only a name and a price. Launchpads let creators add blacklists, sell taxes or extra minting.

### What Tapster does
- **Launchpad that cannot make a scam.** One audited template, every safety rule always on: anti-snipe for 2 blocks, creator tax 0–5% (plus 1% platform fee, 6% total at most), tax increases wait 24h, one change per day, lockable forever, locked at graduation.
- **Bonding curve to GnoSwap.** Constant-product curve with virtual reserves (uint256 math). When full, `Graduate` creates the GnoSwap pool (1% tier, WUGNOT), pays the 100 GNS pool fee from the fee pot first and the bonding fund second, opens the pool at the final curve price, burns unused LP tokens and keeps the position in the realm.
- **Buyer-side score.** 100 points in five groups. Any critical issue (unbounded tax, sell block, blacklist, balance edits, unlimited mint, LP withdraw) means HONEYPOT, 0 points. 80+ earns ✓ Tapster Verified, 70–79 Basic pass.
- **Registry for other realms.** `IsVerified(pkgPath)` and `Score(pkgPath)`, pinned to a code hash. A consumer example realm shows how a dApp gates on it.
- **AI agent with a safety net.** An LLM turns "a cat token, 2% tax" into form fields as JSON only. Fixed rules screen the text before and validate the result after; unsafe requests are refused; with no key or on error the rules work alone. Users always sign in Adena; the agent holds no keys.

### Proof on Onyx (`onyx-1`)
- 12 packages and realms live under `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`; new launches go through `launchpad/v3`, which checks symbols, names and links on chain.
- $TAPX2 launched from the web UI with one Adena signature (the agent saw `TAPX` was taken and proposed `TAPX2`), 96/100.
- $TAPX graduated to GnoSwap at block 1,747,176: 176.98 WUGNOT into LP, 23.79M unused tokens burned, position #19 owned by the realm. Score 85/100, verified on the registry.
- $CAT 96/100 verified. `mooncat`, a deliberately dangerous sample, recorded as HONEYPOT with the exact lines.
- $PINT launched from the Pro form with a picture uploaded from the computer (cropped to 512×512, its SHA-256 in the stored URL), 100/100; then bought with 1 GNOT and partly sold from its token page with live quotes, three Adena signatures in total.
- The board lists every Tapster token across launchpad v1–v3 like Pons, with progress measured on the bonding fund (MCAT 0.48% of 200 GNOT, TAPX 100%).
- CI runs `gno test` against `gnolang/gno` and `gnoswap` `chain/mainnet`, 13/13 packages, 62 tests, plus 171 web unit tests and a mainnet dry run on a local `chain/mainnet` node.

### Proof on Gno.land mainnet (`gnoland-1`)
- 8 packages and realms live since 2026-12-17, enabled by mainnet GPAS: `p/…/tapster/{curve,fees,taxpolicy,antisnipe,score}` and `r/…/tapster/{registry/v1,launchpad/v3,tokenmeta/v1}` under `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`. Same logic as on Onyx; only the namespace and the gnoweb text (English only) differ.
- Deployed from the app's Deploy page with Adena, one `addpkg` per package: 8 transactions, blocks 2,328,171–2,328,269, 0.13 GNOT gas. Storage deposit 15.05 GNOT (150,506 bytes), the same figure the CI dry run measured. Hashes in `docs/MAINNET.md`.
- The web app at https://tapster-three.vercel.app now reads gnoland-1.

### Links
- App: https://tapster-three.vercel.app (board: https://tapster-three.vercel.app/#/board)
- Code: https://github.com/nguyenkhangph/tapster
- Mainnet launchpad: https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v3
- Mainnet registry: https://gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1
- Mainnet demo video (93 s): https://youtu.be/5935tZS7piU · testnet demo (84 s): https://youtu.be/_F90fXc3lOw
- $TAPX on gnoweb (Onyx): https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX

### What's next
Tapster is live on mainnet with the real `mainnet-v1` curve (bonding fund full at ≈ 219,124 GNOT, ≈ $40,000 FDV); launchpad/v3 refuses `demo-v1` on gnoland-1, and Onyx keeps `demo-v1` (200 GNOT) for trying the full flow. Open decisions: who receives LP trading fees after graduation, and what happens to any fee-pot remainder.

---

## 4. Video script (2:50, screen recording + voice) — B07

Record at 1440×900, browser zoom 110%, Adena on Onyx (`onyx-1`) with two faucet claims. Keep the cursor slow. Do not show the seed phrase, private keys or the Vercel env page. Khang decides whether to record, edit and post; nothing is posted automatically.

Before recording: have a square PNG ready (the token picture), and check that `#/board` loads.

| Time | Screen | Voice (EN) |
|---|---|---|
| 0:00–0:15 | Home page, tagline | "On a new chain, a buyer sees a name and a price, and cannot tell a fair token from a trap. Tapster fixes both sides: it only makes clean tokens, and it checks any token before you buy." |
| 0:15–0:40 | Check a token → **Honeypot token (sample)**; switch to **Pro** | "This realm is live on Onyx. Tapster reads its source from the chain: the owner can mint, set a 99% sell tax and blacklist wallets. HONEYPOT, zero points, with the exact lines." |
| 0:40–0:55 | Board → tabs Market cap, Near graduation, Live on GnoSwap; tick **Verified only** | "The board lists every Tapster token on Onyx, like Pons. Progress is the bonding fund against the 200 GNOT target, not the share of tokens sold. Each row carries its score." |
| 0:55–1:10 | Click $TAPX → Graduation (D27) tab | "$TAPX graduated to GnoSwap on its own. The 100 GNS pool fee came from the fee pot first, then the bonding fund. 177 WUGNOT is locked in a full-range position the realm owns." |
| 1:10–1:50 | Create a token, **Pro**: drop the PNG, type name, ticker, description; type `999999` in First buy → error under the field, press **Max**; type "add a blacklist" in the AI bar → refused | "Creating a token is one page. Drop a picture: it is cropped to 512 pixels and its SHA-256 goes on chain. Every field is checked by the same byte rules as the chain, so you never sign a transaction that would fail. The first buy is capped so it cannot swallow the curve. The AI fills the form, but fixed rules have the final word." |
| 1:50–2:10 | **Launch token** → one Adena signature → open the new token page | "One signature launches the token, makes the first buy and stores its description. Anti-snipe, a capped tax and locked liquidity are always on." |
| 2:10–2:30 | Token page → Buy 25% → "You get" → sign | "Anyone can buy or sell on the curve from the token page, with a live quote and a 1% slippage limit." |
| 2:30–2:45 | gnoweb: `consumer` realm showing ✅ ✅ ⛔ ⚪ | "Any dApp can call `IsVerified` before listing a token. This example realm shows the badge for each token." |
| 2:45–2:50 | Rules page, GitHub link | "Tapster: clean tokens on Gno.land. Code, tests and live realms are linked below." |

If `tokenmeta/v1` is not deployed yet when recording, skip the words "and stores its description" at 1:50. The 1:50–2:30 scenes need a real launch and a real buy: record them only after those have been tried once on the preview.


---

### 4b. Updated shot list (≤ 3 min, mainnet first)

Recording and posting are the team's decision; this is only the plan.

| Time | Shot |
|---|---|
| 0:00 | The problem: on a new chain a buyer sees a name and a price, not the code. |
| 0:15 | Mainnet board with the live stats strip. |
| 0:35 | Mainnet $TAPX page: chart from launch through each trade, trades (buy, sell), registry line "✓ attested 100/100". |
| 1:00 | Check the mooncat honeypot: HONEYPOT 0/100 with the exact lines. |
| 1:25 | Create from one sentence; "add a blacklist" is refused. |
| 1:50 | `?net=onyx`: $TAPX graduated on GnoSwap, the D27 graduation record. |
| 2:15 | Profile `#/u/g1dcvh…gwzj`: holdings, activity, launches, creator fees. |
| 2:35 | `registry/v1` on gnoweb, `IsVerified` from another realm. |
| 2:50 | Links and the two BUIDL lines. |

## 5. Short posts (drafts, do not post without approval)

**X:** Tapster for the Gnome Tavern hackathon: a Gno.land launchpad that can only make clean tokens, plus a checker that flags honeypots with the exact lines. $TAPX already graduated to GnoSwap on Onyx. Try it: https://tapster-three.vercel.app

**Discord:** Hi all, Tapster is our Gnome Tavern entry. Paste any realm path to get a 0–100 safety score (HONEYPOT / ✓ Verified), or launch a token from one sentence. Live on Onyx, feedback welcome: https://tapster-three.vercel.app

---

## 6. Tester invite (draft, do not post without approval)

**EN (Gno Discord / X):**
Looking for a few testers for Tapster, our Gnome Tavern entry on the Onyx testnet. Two minutes: paste any realm path to get a 0–100 safety score, or launch a test token from one sentence (testnet GNOT only, faucet link on the page). Tell us what confused you. We only count real wallets, nothing is scripted. https://tapster-three.vercel.app

**VI (nhóm Gno Việt Nam / Telegram):**
Mình cần vài bạn thử Tapster, bài thi Gnome Tavern chạy trên testnet Onyx. Mất 2 phút: dán đường dẫn một realm để xem điểm an toàn 0–100, hoặc ra mắt một token thử bằng một câu mô tả (chỉ dùng GNOT testnet, có link faucet trên trang). Chỗ nào khó hiểu thì báo mình nhé. Số liệu chỉ tính ví thật, không chạy script. https://tapster-three.vercel.app
