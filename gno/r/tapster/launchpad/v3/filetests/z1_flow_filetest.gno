// PKGPATH: gno.land/r/test/flow

// End-to-end bonding flow on the demo-v1 curve:
// launch + dev buy, anti-snipe, normal buy, sell, tax rules, fill the curve.
package flow

import (
	"chain"
	"chain/banker"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gnoland/wugnot"
	"gno.land/r/tapster/launchpad/v3"
)

var (
	creator = testutils.TestAddress("creator")
	sniper  = testutils.TestAddress("sniper")
	alice   = testutils.TestAddress("alice")
	whale   = testutils.TestAddress("whale")
	lp      = chain.PackageAddress("gno.land/r/tapster/launchpad/v3")
	wug     = chain.PackageAddress("gno.land/r/gnoland/wugnot")
)

const gnot = int64(1_000_000)

func check(name string, ok bool) {
	if ok {
		println(name + ": ok")
	} else {
		println(name + ": FAIL")
	}
}

func aborts(f func()) bool { return revive(f) != nil }

func main(cur realm) {
	// Wrap GNOT -> WUGNOT and approve the launchpad for each user.
	// (wugnot.Deposit asserts an origin call, so it is called from main.)
	users := []address{creator, sniper, alice, whale}
	amounts := []int64{10 * gnot, 10 * gnot, 10 * gnot, 300 * gnot}
	for i, who := range users {
		coins := chain.Coins{{"ugnot", amounts[i]}}
		testing.IssueCoins(who, coins)
		testing.SetRealm(testing.NewUserRealm(who))
		testing.SetOriginSend(coins)
		banker.NewBanker(banker.BankerTypeRealmSend, cur).SendCoins(who, wug, coins)
		wugnot.Deposit(cross(cur))
		testing.SetOriginSend(chain.Coins{})
		wugnot.Approve(cross(cur), lp, amounts[i])
	}

	// 1. Launch with a 2% creator tax and a 1 GNOT dev buy in the same tx.
	testing.SetRealm(testing.NewUserRealm(creator))
	launchpad.LaunchToken(cross(cur), "Cat Coin", "CAT", "", "https://x.com/cat", "", "", 200, 1*gnot, true)
	devTokens := launchpad.BalanceOf("CAT", creator)
	check("dev buy in launch tx", devTokens > 14_000_000*gnot)
	check("symbol unique", aborts(func() {
		launchpad.LaunchToken(cross(cur), "Cat 2", "CAT", "", "", "", "", 0, 0, true)
	}))
	check("creator tax > 5% refused", aborts(func() {
		launchpad.LaunchToken(cross(cur), "Dog", "DOG", "", "", "", "", 501, 0, true)
	}))
	check("bad symbols refused", aborts(func() {
		launchpad.LaunchToken(cross(cur), "Slash", "A/B", "", "", "", "", 0, 0, true)
	}) && aborts(func() {
		launchpad.LaunchToken(cross(cur), "Colon", "AB:C", "", "", "", "", 0, 0, true)
	}) && aborts(func() {
		launchpad.LaunchToken(cross(cur), "Lower", "cat", "", "", "", "", 0, 0, true)
	}) && aborts(func() {
		launchpad.LaunchToken(cross(cur), "Long", "ABCDEFGHIJK", "", "", "", "", 0, 0, true)
	}))
	check("markdown name and link refused", aborts(func() {
		launchpad.LaunchToken(cross(cur), "[click](evil)", "EVIL", "", "", "", "", 0, 0, true)
	}) && aborts(func() {
		launchpad.LaunchToken(cross(cur), "Ok", "OK", "", "https://x.com/a)[b](c", "", "", 0, 0, true)
	}))

	// 2. Sniper buys in the launch block: 99% tax, nothing to the creator.
	creatorBefore := wugnot.BalanceOf(creator)
	testing.SetRealm(testing.NewUserRealm(sniper))
	snipeTokens := launchpad.Buy(cross(cur), "CAT", 1*gnot, 0)
	check("sniper gets ~1% worth", snipeTokens < devTokens/50)
	check("snipe tax not paid to creator", wugnot.BalanceOf(creator) == creatorBefore)
	info := launchpad.GetInfo("CAT")
	check("snipe tax locked in realm", info.SnipeLocked > 0)

	// 3. Two blocks later the window is closed; normal 1% + 2% fees.
	testing.SkipHeights(2)
	testing.SetRealm(testing.NewUserRealm(alice))
	got := launchpad.Buy(cross(cur), "CAT", 1*gnot, 0)
	check("normal buy after window", got > 13_000_000*gnot)
	check("creator received 2% tax", wugnot.BalanceOf(creator)-creatorBefore == 20_000)

	// 4. Sell always works; min-out slippage is enforced.
	wBefore := wugnot.BalanceOf(alice)
	check("slippage enforced", aborts(func() {
		launchpad.Sell(cross(cur), "CAT", got/2, 10*gnot)
	}))
	net := launchpad.Sell(cross(cur), "CAT", got/2, 0)
	check("sell pays WUGNOT", net > 0 && wugnot.BalanceOf(alice)-wBefore == net)
	check("cannot sell more than balance", aborts(func() {
		launchpad.Sell(cross(cur), "CAT", got*10, 0)
	}))

	// 5. Tax rules: only creator; increase delayed 24h; one change per day.
	check("non-creator cannot change tax", aborts(func() {
		launchpad.RequestTaxChange(cross(cur), "CAT", 0)
	}))
	testing.SetRealm(testing.NewUserRealm(creator))
	launchpad.RequestTaxChange(cross(cur), "CAT", 400)
	check("increase pending", launchpad.GetInfo("CAT").CreatorTaxBps == 200)
	check("second change same day refused", aborts(func() {
		launchpad.RequestTaxChange(cross(cur), "CAT", 100)
	}))
	testing.SkipHeights(17281) // 5 s per test block ⇒ > 24h
	check("increase applied after 24h", launchpad.GetInfo("CAT").CreatorTaxBps == 400)
	launchpad.LockTaxForever(cross(cur), "CAT")
	check("locked tax refuses change", aborts(func() {
		launchpad.RequestTaxChange(cross(cur), "CAT", 100)
	}))

	// 7. Whale fills the curve; the buy is capped and only charged what is needed.
	testing.SetRealm(testing.NewUserRealm(whale))
	before := wugnot.BalanceOf(whale)
	launchpad.Buy(cross(cur), "CAT", 300*gnot, 0)
	spent := before - wugnot.BalanceOf(whale)
	info = launchpad.GetInfo("CAT")
	check("curve full", info.Status == "full" && info.Sold == info.SoldOnCurve)
	check("capped buy charged less than offered", spent < 300*gnot)
	check("fund R = 200 GNOT", info.Reserve >= 200*gnot-2 && info.Reserve <= 200*gnot+2)
	check("buys refused when full", aborts(func() {
		launchpad.Buy(cross(cur), "CAT", 1*gnot, 0)
	}))

	// 8. Graduation preview (D27): demo pot is small, fund pays the rest.
	g := launchpad.PreviewGraduationFunding("CAT")
	check("D27 cost split", g.FromFeePot+g.FromBondingFund == g.CostTotal)
	check("D27 fund pays shortfall", g.FromBondingFund > 0 && g.LPWugnot == info.Reserve-g.FromBondingFund)
	check("option (a) burns LP excess", g.LPTokensBurned > 0)

	// 9. On-chain score: clean factory token is verified, never honeypot.
	r := launchpad.Score("CAT")
	check("score verified", r.Label == "VERIFIED" && r.Score >= 80)

	// 10. Accounting: realm WUGNOT = fund + fee pot + locked snipe tax.
	check("realm holds fund+pot+snipe", wugnot.BalanceOf(lp) == info.Reserve+info.FeePot+info.SnipeLocked)
}

// Output:
// dev buy in launch tx: ok
// symbol unique: ok
// creator tax > 5% refused: ok
// bad symbols refused: ok
// markdown name and link refused: ok
// sniper gets ~1% worth: ok
// snipe tax not paid to creator: ok
// snipe tax locked in realm: ok
// normal buy after window: ok
// creator received 2% tax: ok
// slippage enforced: ok
// sell pays WUGNOT: ok
// cannot sell more than balance: ok
// non-creator cannot change tax: ok
// increase pending: ok
// second change same day refused: ok
// increase applied after 24h: ok
// locked tax refuses change: ok
// curve full: ok
// capped buy charged less than offered: ok
// fund R = 200 GNOT: ok
// buys refused when full: ok
// D27 cost split: ok
// D27 fund pays shortfall: ok
// option (a) burns LP excess: ok
// score verified: ok
// realm holds fund+pot+snipe: ok
