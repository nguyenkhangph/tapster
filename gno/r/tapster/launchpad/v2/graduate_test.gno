package launchpad

import (
	"testing"

	u256 "gno.land/p/onbloc/uint256/v0"

	"gno.land/p/tapster/curve/v0"
)

func TestIsqrt(t *testing.T) {
	cases := map[string]string{
		"0":                               "0",
		"1":                               "1",
		"15":                              "3",
		"16":                              "4",
		"1000000000000000000000000000000": "1000000000000000",
	}
	for in, want := range cases {
		if got := isqrt(u256.MustFromDecimal(in)).Dec(); got != want {
			t.Errorf("isqrt(%s) = %s, want %s", in, got, want)
		}
	}
	two200 := new(u256.Uint).Lsh(u256.One(), 200)
	if got := isqrt(two200).Dec(); got != "1267650600228229401496703205376" {
		t.Errorf("isqrt(2^200) = %s", got)
	}
}

// Expected values from Python math.isqrt (scripts/curve.py constants).
func TestFinalSqrtPriceX96(t *testing.T) {
	cases := []struct {
		p      curve.Params
		token0 bool
		want   string
	}{
		{curve.DemoV1(), true, "77896919736967632921538912"},
		{curve.DemoV1(), false, "80582155964348731521402482794561"},
		{curve.MainnetV1(), true, "2578401679877553132611242604"},
		{curve.MainnetV1(), false, "2434493346934515202397282085325"},
	}
	for _, c := range cases {
		if got := FinalSqrtPriceX96(c.p, c.token0).Dec(); got != c.want {
			t.Errorf("%s token0=%v: got %s, want %s", c.p.Version, c.token0, got, c.want)
		}
	}
}

func TestSortTokens(t *testing.T) {
	t0, t1, is0 := sortTokens("gno.land/r/g1abc/tapster/launchpad/v2.CAT")
	if !is0 || t0 != "gno.land/r/g1abc/tapster/launchpad/v2.CAT" || t1 != WugnotKey {
		t.Fatalf("address-namespaced token must sort before wugnot: %s %s", t0, t1)
	}
	_, _, is0 = sortTokens("gno.land/r/zz/token.ZZ")
	if is0 {
		t.Fatal("gno.land/r/zz must sort after wugnot")
	}
}
