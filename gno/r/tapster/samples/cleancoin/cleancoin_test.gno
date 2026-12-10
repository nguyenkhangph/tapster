package cleancoin

import "testing"

func TestFixedSupply(t *testing.T) {
	if TotalSupply() != 1_000_000_000_000_000 {
		t.Fatalf("unexpected supply %d", TotalSupply())
	}
}
