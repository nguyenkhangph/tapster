# Graduating a v3 token to GnoSwap (Phase 3)

Goal: fill one `launchpad/v3` token's `demo-v1` curve (200 GNOT bonding fund), graduate it to GnoSwap on Onyx for real, and record the transactions in `docs/verification-log.md`. Every step is signed with Adena on `onyx-1` from `g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj`. Do it before the 17/12 deploy freeze.

Suggested token: **$PINT** (it has a picture, good for the video). On 13/12 its bonding fund held 1.45 GNOT.

## How much GNOT

- Missing from the fund: 200 − 1.45 ≈ **198.55 GNOT** (after fees).
- Every buy pays 1% platform fee + $PINT's 2% creator tax, so about **204.7 GNOT** has to be paid in. You are the creator, so the 2% tax (≈ 4.1 GNOT) comes back to your wallet.
- Gas: the buy ≈ 1 GNOT, the graduation ≈ 8 GNOT (up to 400 M gas; $TAPX used 293 M).
- Total needed in the wallet: **≈ 215 GNOT**. The wallet holds ≈ 48.5 GNOT, so **one Onyx faucet claim (up to 300 GNOT)** is enough.

## Steps

1. **Faucet**: the "Get test GNOT" link on the Create page (or the Onyx faucet page), one claim of 300 GNOT.
2. **Fill the curve**: open https://tapster-three.vercel.app/#/token/v3/PINT → Buy/Sell box → **Connect Adena** → **Buy** → press **Max**.
   - "You get" then reads *"charged only X GNOT (fills the curve)"*: the realm takes only what fills the curve; the rest is not charged.
   - Press **Buy** and sign in Adena (Deposit → Approve → Buy).
3. Wait a few blocks and reload: the status becomes **full** and the Buy/Sell box turns into a **"Graduate to GnoSwap"** button.
4. Press **Graduate to GnoSwap** and sign in Adena (one call, `Graduate("PINT", 0)`). Anyone may call it; the realm then:
   - swaps WUGNOT for the 100 GNS pool-creation fee (live price, at most the quote + 5%), paid from the fee pot first and then the bonding fund (D27);
   - creates the 1% PINT/WUGNOT pool at the curve's final price;
   - mints a full-range LP position owned by the realm itself (locked forever);
   - locks the creator tax and sets the status to `graduated`.
5. Open the **Graduation (D27)** tab on the token page: pool, position #, the 100 GNS cost, the fee pot / bonding fund split, WUGNOT into LP. The board moves $PINT to **Live on GnoSwap** and the ✓ comes back (a graduated token always counts as mature).
6. Send the two hashes (the filling buy and the graduation) to record them in `docs/verification-log.md`.

## If something fails

- **"curve is not full"**: the buy did not fill it; buy the rest (press Max again).
- **"GNS price above the safety cap"**: the GNS price on Onyx is above the realm's safety cap; wait and retry, do not force it.
- **"existing pool price is too far from the final curve price"**: someone already created a PINT/WUGNOT pool at another price; the realm waits instead of adding LP at a wrong price. Report it to decide what to do.
- **Out of gas**: report it; the gas limit (400 M today) can be raised.
