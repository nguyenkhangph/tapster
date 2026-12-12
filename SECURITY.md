# Security notes (self-audit — no independent audit yet)

Tapster is hackathon software on a testnet. **This is a self-review, not an independent audit.** Do not hold real funds with it before an independent audit.

## Threat model

| Asset | Attacker | Threat | Mitigation (where) |
|---|---|---|---|
| WUGNOT in the curve | Creator | Withdraw / rug | No withdraw function exists in `launchpad` (realm holds fund + fee pot + locked snipe tax; filetest checks the balance equals their sum) |
| Mint authority | Creator / admin | Mint more | `PrivateLedger` lives inside the realm; the only `Mint` call is in `buy` (and the LP allocation at graduation, spike) |
| Price at launch | Sniper | Buy in the launch block | 99% total fee for non-creators during 2 blocks; the excess is locked forever, never paid to the creator (`fees.Take`, filetest step 2) |
| Tax | Creator | Raise tax suddenly | Max 5%, increase waits 24h, one change per 24h, lock forever (`taxpolicy`, tests) |
| Selling | Creator | Block sells | `Sell` has no blocking state other than slippage and balance; no pause/blacklist functions |
| Transfers | — | Hidden transfer tax | Tokens are plain `grc20`; fees exist only in `Buy`/`Sell` |
| Attestations | Fake writer / scanner | ✓ on a bad token | Only the scanner address writes; label recomputed from score; `critical ⇒ HONEYPOT 0` enforced in the registry; code hash pinned, `Revoke` when it changes |
| Scanner | Clever token | Evade heuristics | Rules are versioned (`score-v0.1`), reasons are public; the web analyzer is a heuristic and says so |
| User | Phishing UI | Sign the wrong thing | The create page lists every message before signing; the agent parser never signs |

## Trust assumptions

- GnoSwap pool/position/router are upgradable by GnoSwap governance.
- Onyx package enabling depends on the gpao oracle ("inert" policy).
- The registry scanner role is held by the deployer address (published in the registry's `Render`).
- A score is not investment advice and cannot catch off-chain fraud.

## Known limitations

- LP fees collected by `CollectLPFees` stay in the realm until the fee recipient is decided.
- Holder concentration on-chain only counts addresses that bought on the curve (transfers are not tracked) and scans at most 1,000 holders.
- Symbols on launchpad v1/v2 are only checked for uniqueness; v3 enforces `^[A-Z][A-Z0-9]{1,9}$`, plain-text names and plain links.
- The web agent's and image upload's rate limits use Vercel KV when configured, otherwise server memory per instance; the LLM provider's and Vercel Blob's spending limits are the hard caps.
- Token images are stored off chain (Vercel Blob); only the URL and the SHA-256 are on chain. `/api/upload-image` checks MIME, magic bytes, a square 256–1024 px size and ≤ 256 KB.
- The web app sends a Content-Security-Policy in report-only mode for now.
- Rounding dust (≤ 1 ugnot per buy) goes to the fee pot.
- The fee pot left after graduation has no withdraw path (who receives the leftover 1% platform revenue is not decided yet).

## Reporting

Open a private security advisory on the GitHub repository.
