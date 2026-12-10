# 🍺 Tapster

**Create clean tokens on Gno.land. Check any token before you buy.**
*Tạo token sạch trên Gno.land. Kiểm tra mọi token trước khi mua.*

Tapster is a launchpad that can only make clean tokens, plus a buyer-side scanner that scores any Gno token from 0 to 100, labels dangerous ones **HONEYPOT**, and gives **✓ Tapster Verified** only to safe ones. Other realms can read the badge through `IsVerified` / `Score`.

Built for the Gnome Tavern hackathon (Gno.land, DoraHacks).

**Web app:** https://tapster-three.vercel.app · **CI:** [![gno](https://github.com/nguyenkhangph/tapster/actions/workflows/gno.yml/badge.svg)](https://github.com/nguyenkhangph/tapster/actions/workflows/gno.yml)

> **Status (2026-12-10):** all 8 packages/realms are **live on Onyx** (`onyx-1`, see the table below) and tested in CI (`gno test` against `gnolang/gno` `chain/mainnet`). **Graduation to GnoSwap works on Onyx** (`launchpad/v2`, token $TAPX graduated 2026-12-10, see [docs/verification-log.md](docs/verification-log.md)). The web app runs the scanner, curve simulator, AI-assisted launch form and Adena signing against these realms. Submission drafts: [docs/submission.md](docs/submission.md). See [What works today](#what-works-today--tính-năng-và-bằng-chứng).

---

## Live on Onyx (`onyx-1`)

Deployed 2026-12-10 00:37–00:47 UTC+7 by `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj` through the web app's Deploy page (Adena `/vm.m_addpkg`, one signature per package).

| Package | gnoweb |
|---|---|
| launchpad **v2** (factory + bonding + `Graduate`) | [r/g1dcvhx3…/tapster/launchpad/v2](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2) · graduated token [$TAPX](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX) |
| launchpad v1 (first deploy, no graduation) | [r/g1dcvhx3…/tapster/launchpad/v1](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v1) |
| registry (`IsVerified` / `Score`) | [r/g1dcvhx3…/tapster/registry/v1](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/registry/v1) |
| sample tokens | [cleancoin](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/cleancoin) (clean, fixed supply) · [mooncat](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat) (**deliberately dangerous sample**) |
| consumer example | [r/g1dcvhx3…/tapster/consumer](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/consumer) |
| curve, fees, taxpolicy, antisnipe, score | `gno.land/p/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/{curve,fees,taxpolicy,antisnipe,score}/v0` |

## Demo data on Onyx (A1) — real, labelled

| Token | How it was made | Scanner result | Registry (`IsVerified`) | Shown by `consumer` |
|---|---|---|---|---|
| **$TAPX** (launchpad v2) | launched + curve filled in one signature, then **graduated to GnoSwap** | ✓ 85/100 (on-chain score; −15 because the creator holds everything) | ✅ true | ✅ ✓ Tapster Verified (85/100) |
| **$CAT** (launchpad v1) | first launch, 2% tax, 1 GNOT dev buy | ✓ 96/100 | ✅ true | ✅ ✓ Tapster Verified (96/100) |
| **mooncat** (sample realm) | deliberately dangerous: owner mint, unbounded 99% sell tax to owner, blacklist | ⛔ HONEYPOT 0 — points at `SetSellTax()` l.46, `BlacklistWallet()` l.52, `Mint()` l.40, `sellTax = 99` | false (HONEYPOT) | ⛔ HONEYPOT — do not buy |
| **cleancoin** (sample realm) | fixed supply, no owner powers, no pool | no critical issue; 40 points "not checked" (liquidity/holders unknown from source) | not recorded | ⚪ Not scanned by Tapster |

The 70–79 "Đạt cơ bản / Basic" label (shown in the Rules legend) has **no live example**: Tapster tokens score ≥ 80 by construction and a source-only scan of an external token cannot exceed ~60 without pool/holder data. The label is covered by unit tests and the registry filetest.

## Quick start for judges (60 s)

1. Open https://tapster-three.vercel.app/#/scan/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat → **HONEYPOT 0/100** read from the live chain, with the exact lines.
2. On the Check page click **$TAPX (on GnoSwap)** (or open https://tapster-three.vercel.app/#/scan/gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2.TAPX ), switch to **Pro** → ✓ 85/100 computed on-chain, every rule and its points.
3. Open [$TAPX on gnoweb](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX) → graduated to GnoSwap, LP locked, pool-fee split on chain.
4. **Bonding curve** → toggle `demo-v1` / `mainnet-v1` → see who pays the 100 GNS pool fee.
5. Read the realm code: [`gno/r/tapster/launchpad/v1`](gno/r/tapster/launchpad/v1), and the end-to-end filetest [`z1_flow_filetest.gno`](gno/r/tapster/launchpad/v1/filetests/z1_flow_filetest.gno).

---

## Why / Vì sao

Gno has launchpads (Samcrew, Gnomi, and hackathon entries such as Moonshine and MintQuest) and many realm *code* scanners for developers. In the 232 hackathon builds listed on 2026-12-06 and the ecosystem projects we looked at, we did not find a **buyer-side** token score with a HONEYPOT label and a verified badge. Tapster is that, joined to a launchpad that can only produce tokens that pass it.

Gno đã có launchpad và nhiều công cụ soi lỗi code realm cho dev. Theo danh sách 232 bài ngày 6/12/2026 và các dự án hệ sinh thái đã xem, chưa thấy công cụ chấm điểm **phía người mua** có nhãn HONEYPOT và dấu ✓. Tapster làm việc đó, kèm launchpad chỉ tạo ra token đạt chuẩn.

## How it works

```
Newbie / Pro web ──(user signs in Adena: wrap + approve + call)──► r/tapster/launchpad/v1
      │                                                              factory + bonding curve (WUGNOT)
      │ read-only RPC (vm/qfile, vm/qeval)                            fees · tax policy · anti-snipe · Render
      ▼                                                                       │ uses
 scanner (rules in /p/tapster/score)  ──scanner address writes──► r/tapster/registry/v1 ◄── any realm: IsVerified / Score
                                                                              ▲
                                                               r/tapster/consumer (example importer)
 /p/tapster/{curve,fees,taxpolicy,antisnipe,score}  — reusable packages, no state, no funds
```

| Path | What |
|---|---|
| `gno/p/tapster/curve/v0` | Constant-product curve with virtual reserves (uint256), `mainnet-v1` / `demo-v1`, D27 graduation split |
| `gno/p/tapster/fees/v0` | 1% platform + 0–5% creator (≤6%), 99% anti-snipe that never pays the creator |
| `gno/p/tapster/taxpolicy/v0` | Decrease now, increase after 24h, one change per day, public history, lock forever |
| `gno/p/tapster/antisnipe/v0` | Anti-snipe window in **blocks** (2 ≈ 7.6 s on Onyx) |
| `gno/p/tapster/score/v0` | Deterministic 100-point rules, HONEYPOT / BASIC / VERIFIED |
| `gno/r/tapster/launchpad/v1` | Factory + bonding Buy/Sell + tax + on-chain `Score(symbol)` + gnoweb `Render` with `<gno-form>` |
| `gno/r/tapster/registry/v1` | Attestations pinned to a code hash; `IsVerified`, `IsVerifiedHash`, `Score`, `Revoke` |
| `gno/r/tapster/consumer` | 40-line example of another realm using the badge |
| `web/` | Vite + React app (VI/EN, Newbie/Pro, mobile) |
| `scripts/curve.py` | Reproduces every curve number |
| `scripts/deploy.sh` | Deploys everything under your `g1…` namespace in dependency order |

## Token rules / Luật token

| | |
|---|---|
| Platform fee | 1% of every bonding buy/sell → per-token **fee pot** |
| Creator tax | 0–5% (bps 0–500, decimals allowed); total ≤ 6% |
| Tax changes | Decrease immediate; increase after 24h; max one change per 24h; public history |
| Tax lock | Creator button; automatic at graduation (Q1 default) |
| Anti-snipe | 2 blocks: non-creator buys pay 99%; the excess is **locked forever**, never paid to the creator. The creator's first buy is inside the launch transaction |
| Transfers | **No fee.** Tokens are plain GRC20 (`p/nt/grc20/v0`) so GnoSwap can trade them. Fees and anti-snipe exist **only** in `Buy`/`Sell` |
| Never | Honeypot, sell block, blacklist, pause, clawback, set-balance, transfer tax, admin withdraw |

## The 100-point score / Thang 100 điểm

Any critical issue ⇒ **HONEYPOT, 0, never ✓**: buy/sell tax ≥ 50%, cannot sell or whitelist-only selling, owner raises tax without limit, blacklist/freeze, owner edits balances or takes tokens, unlimited owner mint, LP withdraw function.

Otherwise: owner 25 · liquidity 25 · tax 20 · holders 15 · code 15. **≥ 80 ✓ Tapster Verified**, **70–79 Đạt cơ bản / Basic**, < 70 no positive label. Full table: [`score.gno`](gno/p/tapster/score/v0/score.gno).

- Tapster tokens are scored **on-chain** from realm state (`launchpad.Score(symbol)`).
- The web scanner reads any package's source from Onyx and applies the same rules. It is a static heuristic: liquidity and holder rules are marked **not checked** and earn no points, so source alone cannot reach ✓. Only the registry grants ✓.

## Bonding curve and graduation

Constant product with virtual reserves (pump.fun shape, q = 0.35292), priced in **WUGNOT** because a realm cannot wrap GNOT (`wugnot.Deposit` asserts an origin call); the wallet bundles `Deposit + Approve + call` in one signature.

| | `mainnet-v1` (D25) | `demo-v1` (testnet, **symbolic**) |
|---|---|---|
| Sold on curve / for LP | 79.313% / 20.687% | same |
| FDV start → full | 72,069 → 1,059,112 GNOT (≈ 2,722 → **40,000 USD** at 0.03776748 USD/GNOT, CoinGecko 2026-12-09 16:12 UTC+7) | 65.78 → 966.68 GNOT |
| Bonding fund when full (R) | 219,124 GNOT | **200 GNOT** |
| Gross to fill (tax 0% / 5%) | ≈ 221,337 / 233,110 GNOT | 202.02 / 212.77 GNOT |

> **TESTNET DEMO – số tượng trưng, không phản ánh vốn hoá thật.** The demo curve is full when the bonding fund holds 200 testnet GNOT. Two faucet requests (2 × 300 GNOT) are enough to fill it.

### Ai trả phí tạo pool và chi phí thêm thanh khoản? / Who pays the pool fee and LP costs? (D27)

Khi một token tốt nghiệp lên GnoSwap, GnoSwap thu phí tạo pool 100 GNS (cả trên testnet lẫn mainnet; đọc on-chain trên Onyx), và việc thêm thanh khoản còn tốn phí swap, gas và cọc lưu trữ. Tapster trả các khoản này **trước tiên bằng phí giao dịch 1% mà đường cong đã thu được** trong lúc giao dịch. Nếu khoản phí tích luỹ này không đủ, **phần thiếu được lấy từ quỹ bonding**, nên việc tốt nghiệp không bao giờ bị kẹt. Trên bản thật (`mainnet-v1`), phí 1% tích luỹ khoảng 2.213 GNOT, lớn hơn nhiều so với chi phí khoảng 25–26 GNOT, nên quỹ bonding ≈219.124 GNOT đi vào thanh khoản **toàn bộ**. Trên bản demo testnet (`demo-v1`, **số tượng trưng**), quỹ chỉ 200 GNOT nên phí 1% chỉ tích luỹ khoảng 2 GNOT; phần thiếu khoảng 23–24 GNOT lấy từ quỹ bonding, còn khoảng 176–177 GNOT vào thanh khoản. Trang token hiển thị rõ bao nhiêu đến từ hũ phí và bao nhiêu từ quỹ bonding.

| (cost 24.66 GNOT measured 2026-12-09) | `mainnet-v1` | `demo-v1` |
|---|---|---|
| Fee pot when full | ≈ 2,213.38 | ≈ 2.02 |
| From fee pot / from bonding fund | 24.66 / 0 | 2.02 / 22.64 |
| WUGNOT into LP | 219,124.32 (all) | 177.36 |
| LP tokens paired / burned (option (a)) | 206,869,886 / 0 (pool ≤ 0.02% above final price) | 183,475,326 / 23,394,559 |

Pool opens at the final curve price (option (a)): only the tokens needed are paired, the rest of the LP allocation is burned, never sent to the creator. The 100 GNS cost changes with the GNS price, so graduation must read `router.DrySwapRoute` at execution time.

## What works today / Tính năng và bằng chứng

| Feature | Evidence | State |
|---|---|---|
| Curve math, fees, tax policy, anti-snipe, score rules | `gno test` in CI (`.github/workflows/gno.yml`): 8/8 packages ok, 35 unit tests + 2 filetests pass on `gnolang/gno` `chain/mainnet` (2026-12-09) | ✅ code + tests |
| Launch, dev buy in same tx, anti-snipe, buy, sell, tax rules, fill curve, D27 preview, on-chain score, fund accounting | [`z1_flow_filetest.gno`](gno/r/tapster/launchpad/v1/filetests/z1_flow_filetest.gno) | ✅ code + filetest |
| Registry: scanner-only writes, HONEYPOT forced to 0, hash pin, revoke | [`z1_registry_filetest.gno`](gno/r/tapster/registry/v1/filetests/z1_registry_filetest.gno) | ✅ code + filetest |
| gnoweb pages (`Render`): list, token page, stats, registry | links above | ✅ live on Onyx |
| Web scanner (samples + any Onyx package + live $TAPX/$CAT), share link, VI/EN, Newbie/Pro, mobile, 3D score glass (three.js, SVG fallback) | https://tapster-three.vercel.app, `web/`, 28 vitest tests | ✅ live, reads Onyx packages from the browser |
| Create token flow (3 steps), AI "describe it" filler that refuses unsafe requests and checks the symbol on chain, one Adena signature, gnokey commands | `web/src/components/Create.tsx`, `intent.ts` tests | ✅ live: $TAPX2 launched from the web UI on 10/12 (agent swapped the taken TAPX → TAPX2), 96/100 verified |
| Deployment on Onyx | web Deploy page (`#/deploy`) or `scripts/deploy.sh` | ✅ 8/8 live |
| Graduation to GnoSwap (swap 100 GNS, CreatePool at final price, full-range LP owned by the realm, tax lock, pool-fee split) | [$TAPX on gnoweb](https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX), tx `8b1f1db2…`, `graduate.gno` + `graduate_test.gno` (CI compiles against GnoSwap `chain/mainnet`) | ✅ live on Onyx |
| Agent (web): an LLM turns the request into JSON, fixed rules have the final word, on-chain symbol check, rule-only fallback | `web/api/agent.ts`, `web/src/lib/agent.ts` + tests | ✅ live (OpenAI-compatible provider; Claude API supported by env var) |
| Agent (MCP clients): gnomcp skill to scan realms and prepare launches; simulates only, the user signs | `agent/`, `.mcp.json` | ✅ written; needs gnomcp installed locally |
| Presale + KYC | — | ❌ stretch |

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
3. The fixed rules validate that JSON again and can refuse it (`web/src/lib/agent.ts`, unit-tested: an unsafe request is refused even if the LLM says "create").
4. The user reviews the form and signs in Adena.

No `ANTHROPIC_API_KEY`, or any LLM error ⇒ the agent falls back to the rule-based parser, so the demo never breaks. The UI says which path was used.

Configuration (Vercel → Project → Environment Variables, secrets never in the repo), one of:
- official Claude API: `ANTHROPIC_API_KEY`, optional `AGENT_MODEL` (default a small Claude model);
- any OpenAI-compatible endpoint: `LLM_BASE_URL` (…/v1), `LLM_API_KEY`, `LLM_MODEL`. A third-party relay cannot be verified to serve the model it names; the UI then says "via an OpenAI-compatible provider".

Set a monthly spending limit on the account. Requests are capped at 400 characters and 300 output tokens.

For coding agents (Claude Code, Cursor, …) the same flows run through gnomcp: see [agent/README.md](agent/README.md).

## Security

See [SECURITY.md](SECURITY.md) (self-audit, threat model, known limits). A score is not investment advice.

## Roadmap

Day-1 spike → deploy on Onyx → `Graduate` on GnoSwap → off-chain scanner writing attestations → LLM agent on gnomcp (ghost-writes only from verified blocks; the user always signs) → NFT (GRC721) template → mainnet after an independent audit. Versioned paths (`/v1`, `/v0`): old tokens keep living on their version.

## Decisions still open

Q1 tax lock (default: button + auto at graduation) · Q2 direct-create fee (default: free during the hackathon) · Q3 ✓ threshold (default 80) · Q4 name (Tapster, provisional) · 2% price tolerance when the pool already exists · owner of the leftover 1% fee pot after graduation.

## License

MIT
