# Graduation to GnoSwap — spike draft (not compiled, not deployed)

`Graduate` is **not in the deployed realm yet**: GnoSwap packages are not part of the
`gnolang/gno` examples tree, so CI cannot compile against them, and nothing has been
sent to Onyx. The realm already computes the D27 split (`PreviewGraduationFunding`)
and moves a full curve to status `full`. This file is the draft to try in the day-1
spike, following spec 8.1 (plan A + D24 + D27). Signatures come from reading the
on-chain source on 2026-12-09 and must be re-checked with `gno doc` before use.

```go
// Graduate: anyone can call when the curve is full. Atomic: any panic reverts
// everything and the token stays "full, waiting for graduation".
func Graduate(cur realm, symbol string, gnsSwapMaxIn int64) {
	t := mustGet(symbol)
	assert(t.Status == StatusFull, "curve not full")

	const gnsOut = "100000000" // 100 GNS, 6 decimals
	poolKey := sortedKey(t.TokenKey(), wugnotKey) + ":10000"

	cost := int64(0)
	if !pool.ExistsPoolPath(poolKey) {
		quote := dryQuote() // router.DrySwapRoute(wugnot, gns, gnsOut, "EXACT_OUT", route, "100", max)
		cap := min(gnsSwapMaxIn, quote*(10_000+500)/10_000) // 5% buffer, ≤ GnsSwapCapAbs
		wugnot.Approve(cross(cur), routerAddr, cap)
		in, _ := router.ExactOutSingleSwapRoute(cross(cur), wugnotKey, gnsKey, gnsOut,
			route, strconv.FormatInt(cap, 10), "0", time.Now().Unix()+600, "")
		cost = parse(in)
		gns.Approve(cross(cur), poolAddr, 100_000_000)
		pool.CreatePool(cross(cur), token0, token1, 10000, sqrtPriceX96AtFinalCurvePrice)
	} else {
		// Pool already exists: refuse if its price is > 2% away from the final
		// curve price (TODO(decision): 2% tolerance), else add LP without paying 100 GNS.
	}

	f := curve.PlanGraduation(t.Params, curve.RealReserve(t.Params, t.Sold), t.FeePot, cost)
	checkErr(t.ledger.Mint(cur.Address(), f.LPTokensPaired)) // LP allocation only
	// approve token + WUGNOT to the pool, then:
	position.Mint(cross(cur), token0, token1, 10000, minTick, maxTick,
		amount0, amount1, "0", "0", time.Now().Unix()+600, cur.Address(), "")
	t.Status = StatusGraduated
	t.Tax.Lock(now()) // Q1 default (a)
	chain.Emit("Graduate", "costTotal", …, "fromFeePot", …, "fromBondingFund", …,
		"lpWugnot", …, "lpTokensPaired", …, "lpTokensBurned", …, "positionId", …)
}
```

No function transfers the position NFT or calls `DecreaseLiquidity`, so the LP is
locked; `CollectLPFees` keeps fee collection. GnoSwap itself is upgradable by its
governance — "locked" means Tapster has no withdrawal path.
