package launchpad

import "testing"

func TestFmtUnits(t *testing.T) {
	cases := map[int64]string{
		0:                 "0",
		1_000_000:         "1",
		1_500_000:         "1.5",
		200_000_000:       "200",
		219_124_317_792:   "219,124.31",
		1_059_112_230_938: "1,059,112.23",
	}
	for in, want := range cases {
		if got := fmtUnits(in); got != want {
			t.Errorf("fmtUnits(%d) = %q, want %q", in, got, want)
		}
	}
}

func TestInsertTop(t *testing.T) {
	var top []int64
	for _, v := range []int64{5, 1, 9, 3, 7, 2, 8, 6, 4, 10, 0, 11} {
		top = insertTop(top, v, 3)
	}
	if len(top) != 3 || top[0] != 11 || top[1] != 10 || top[2] != 9 {
		t.Fatalf("unexpected top: %v", top)
	}
}

func TestRenderEmpty(t *testing.T) {
	out := Render("")
	if len(out) == 0 {
		t.Fatal("empty render")
	}
	if Render("nope") == "" {
		t.Fatal("not-found page must render")
	}
}
