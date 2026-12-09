package curve

import (
	"testing"
)

const gnot = int64(1_000_000)

func approx(t *testing.T, name string, got, want, tol int64) {
	t.Helper()
	d := got - want
	if d < 0 {
		d = -d
	}
	if d > tol {
		t.Errorf("%s: got %d, want %d (±%d)", name, got, want, tol)
	}
}

func TestValidate(t *testing.T) {
	if err := Validate(MainnetV1(), "onyx-1"); err != nil {
		t.Fatalf("mainnet params invalid: %v", err)
	}
	if err := Validate(DemoV1(), "onyx-1"); err != nil {
		t.Fatalf("demo params must be accepted on onyx-1: %v", err)
	}
	if err := Validate(DemoV1(), MainnetChainID); err != ErrDemoOnMainnet {
		t.Fatalf("demo params must be refused on mainnet, got %v", err)
	}
	if err := Validate(MainnetV1(), MainnetChainID); err != nil {
		t.Fatalf("mainnet-v1 must be accepted on mainnet: %v", err)
	}
	bad := MainnetV1()
	bad.SoldOnCurve = bad.Supply
	if Validate(bad, "onyx-1") == nil {
		t.Fatal("sold == supply must be invalid")
	}
}

func TestSupplySplit(t *testing.T) {
	p := MainnetV1()
	if p.SoldOnCurve+p.LPAllocation() != p.Supply {
		t.Fatal("sold + LP must equal supply")
	}
}

// Numbers cross-checked against scripts/curve.py (spec 8.1b / 8.1c).
func TestMainnetEndpoints(t *testing.T) {
	p := MainnetV1()
	if RealReserve(p, 0) != 0 {
		t.Fatalf("reserve at 0 must be 0, got %d", RealReserve(p, 0))
	}
	approx(t, "R full", RealReserve(p, p.SoldOnCurve), 219_124_317_792, 2)
	approx(t, "FDV start", FDV(p, 0), 72_069*gnot, gnot)
	approx(t, "FDV end", FDV(p, p.SoldOnCurve), 1_059_112*gnot, gnot)
}

func TestDemoEndpoints(t *testing.T) {
	p := DemoV1()
	approx(t, "R full", RealReserve(p, p.SoldOnCurve), 200*gnot, 2)
	approx(t, "FDV start", FDV(p, 0), 65_780_000, 10_000)
	approx(t, "FDV end", FDV(p, p.SoldOnCurve), 966_680_000, 10_000)
}

func TestProgressTable(t *testing.T) {
	p := MainnetV1()
	// 25 / 50 / 75 % of the curve: real WUGNOT in the fund (spec 8.1b table).
	approx(t, "25%", RealReserve(p, p.SoldOnCurve/4), 17_529*gnot, gnot)
	approx(t, "50%", RealReserve(p, p.SoldOnCurve/2), 45_334*gnot, gnot)
	approx(t, "75%", RealReserve(p, p.SoldOnCurve*3/4), 96_198*gnot, gnot)
}

func TestMonotonicPrice(t *testing.T) {
	p := MainnetV1()
	prev := SpotPriceE18(p, 0)
	step := p.SoldOnCurve / 20
	for s := step; s <= p.SoldOnCurve; s += step {
		cur := SpotPriceE18(p, s)
		if !cur.Gt(prev) {
			t.Fatalf("price not increasing at sold=%d", s)
		}
		prev = cur
	}
}

func TestBuyThenSellNoProfit(t *testing.T) {
	p := DemoV1()
	sold := int64(0)
	ins := []int64{1, 999, 100_000, 1 * gnot, 7*gnot + 3, 33 * gnot}
	for _, in := range ins {
		out, used, err := BuyQuote(p, sold, in)
		if err != nil {
			if in == 1 && err == ErrInsufficientIn {
				continue
			}
			t.Fatalf("buy %d: %v", in, err)
		}
		if used > in {
			t.Fatalf("used %d > in %d", used, in)
		}
		back, err := SellQuote(p, sold+out, out)
		if err != nil {
			t.Fatalf("sell: %v", err)
		}
		if back > used {
			t.Fatalf("round trip created value: in %d used %d back %d", in, used, back)
		}
		sold += out
	}
}

func TestBuyCapsAtFull(t *testing.T) {
	p := DemoV1()
	out, used, err := BuyQuote(p, 0, 10_000*gnot)
	if err != nil {
		t.Fatal(err)
	}
	if out != p.SoldOnCurve {
		t.Fatalf("expected cap at %d, got %d", p.SoldOnCurve, out)
	}
	approx(t, "used to fill", used, 200*gnot, 2)
	if !IsFull(p, out) {
		t.Fatal("curve must be full")
	}
	if _, _, err := BuyQuote(p, out, gnot); err != ErrCurveFull {
		t.Fatalf("buy on full curve must fail, got %v", err)
	}
}

func TestDemoFirstBuy(t *testing.T) {
	// spec 8.1c: 1 GNOT gross (0.99 net after 1% platform fee) ≈ 14.84M tokens.
	p := DemoV1()
	out, _, err := BuyQuote(p, 0, 990_000)
	if err != nil {
		t.Fatal(err)
	}
	approx(t, "tokens for 1 GNOT gross", out/1_000_000, 14_840_000, 20_000)
}

func TestSellErrors(t *testing.T) {
	p := DemoV1()
	if _, err := SellQuote(p, 10, 11); err != ErrOversell {
		t.Fatalf("oversell must fail, got %v", err)
	}
	if _, err := SellQuote(p, 10, 0); err != ErrZeroAmount {
		t.Fatalf("zero sell must fail, got %v", err)
	}
}

// D27 funding, spec 8.1d.
func TestFundingMainnet(t *testing.T) {
	p := MainnetV1()
	R := RealReserve(p, p.SoldOnCurve)
	pot := R / 99 // 1% of gross = R/0.99*0.01
	f := PlanGraduation(p, R, pot, 24_658_817)
	if f.FromBondingFund != 0 || f.LPWugnot != R {
		t.Fatalf("mainnet: LP must receive the whole fund, got %+v", f)
	}
	if f.LPTokensBurned != 0 || f.LPTokensPaired != p.LPAllocation() {
		t.Fatalf("mainnet: no burn expected, got %+v", f)
	}
	if f.FromFeePot+f.FromBondingFund != f.CostTotal {
		t.Fatal("cost not conserved")
	}
}

func TestFundingDemo(t *testing.T) {
	p := DemoV1()
	R := RealReserve(p, p.SoldOnCurve)
	pot := R / 99
	f := PlanGraduation(p, R, pot, 24_658_817)
	approx(t, "fromFund", f.FromBondingFund, 22_638_615, 2)
	approx(t, "LP WUGNOT", f.LPWugnot, 177_361_385, 2)
	approx(t, "paired", f.LPTokensPaired/1_000_000, 183_475_327, 2)
	if f.LPTokensPaired+f.LPTokensBurned != p.LPAllocation() {
		t.Fatal("paired + burned must equal LP allocation")
	}
	if R != f.LPWugnot+f.FromBondingFund {
		t.Fatal("R must equal LP + fromFund")
	}
	if f.FeePotLeft != 0 {
		t.Fatal("demo fee pot must be exhausted")
	}
}

func TestFundingZeroPot(t *testing.T) {
	p := DemoV1()
	f := PlanGraduation(p, 200*gnot, 0, 25*gnot)
	if f.FromFeePot != 0 || f.FromBondingFund != 25*gnot || f.LPWugnot != 175*gnot {
		t.Fatalf("zero pot: %+v", f)
	}
}
