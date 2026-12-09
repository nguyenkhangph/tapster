package fees

import "testing"

func TestCreatorBpsRange(t *testing.T) {
	for _, ok := range []int{0, 1, 10, 250, 500} {
		if ValidateCreatorBps(ok) != nil {
			t.Errorf("%d bps must be valid", ok)
		}
	}
	for _, bad := range []int{-1, 501, 10000} {
		if ValidateCreatorBps(bad) == nil {
			t.Errorf("%d bps must be invalid", bad)
		}
	}
}

func TestTotalNeverAbove6Percent(t *testing.T) {
	for bps := 0; bps <= MaxCreatorBps; bps += 7 {
		for _, g := range []int64{0, 1, 99, 100, 12345, 1_000_000, 987_654_321_000} {
			s := Take(g, bps, false)
			fee := s.Platform + s.Creator + s.Snipe
			if fee*BPS > g*MaxTotalBps {
				t.Fatalf("fee %d > 6%% of %d (bps %d)", fee, g, bps)
			}
			if s.Net+fee != g {
				t.Fatalf("split not conserved: %+v", s)
			}
		}
	}
}

func TestExample3Percent(t *testing.T) {
	s := Take(1_000_000, 300, false)
	if s.Platform != 10_000 || s.Creator != 30_000 || s.Net != 960_000 {
		t.Fatalf("unexpected split %+v", s)
	}
	if TotalBps(300, false) != 400 {
		t.Fatal("creator 3% must give total 4%")
	}
}

func TestDecimalTax(t *testing.T) {
	// 0.1% = 10 bps
	s := Take(1_000_000, 10, false)
	if s.Creator != 1_000 {
		t.Fatalf("0.1%% creator tax expected 1000, got %d", s.Creator)
	}
}

func TestSnipeNeverPaysCreator(t *testing.T) {
	s := Take(1_000_000, 500, true)
	if s.Creator != 0 {
		t.Fatal("anti-snipe tax must not go to the creator")
	}
	if s.Platform+s.Snipe != 990_000 || s.Net != 10_000 {
		t.Fatalf("anti-snipe must take 99%%: %+v", s)
	}
}

func TestGrossForNet(t *testing.T) {
	for _, bps := range []int{0, 37, 500} {
		for _, net := range []int64{1, 999, 1_000_000, 200_000_000} {
			g := GrossForNet(net, bps)
			if Take(g, bps, false).Net < net {
				t.Fatalf("gross %d does not cover net %d", g, net)
			}
			// gross never exceeds the exact ratio by more than one unit + rounding
			keep := int64(BPS - PlatformBps - bps)
			if g*keep > net*BPS+2*BPS {
				t.Fatalf("gross %d too large for net %d", g, net)
			}
		}
	}
}
