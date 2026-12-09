package antisnipe

import "testing"

func TestWindow(t *testing.T) {
	creator := address("g1creator000000000000000000000000000000")
	sniper := address("g1sniper0000000000000000000000000000000")
	w := Window{LaunchHeight: 100, Blocks: DefaultBlocks, Creator: creator}

	if !w.Applies(sniper, 100) {
		t.Fatal("same block as launch must be taxed")
	}
	if !w.Applies(sniper, 101) {
		t.Fatal("next block must be taxed")
	}
	if w.Applies(sniper, 102) {
		t.Fatal("block launch+2 must be outside the window")
	}
	if w.Applies(sniper, 99) {
		t.Fatal("before launch must not be taxed")
	}
	if w.Applies(creator, 100) {
		t.Fatal("creator must never pay anti-snipe")
	}
	if (Window{LaunchHeight: 1, Blocks: 0}).Active(1) {
		t.Fatal("zero-block window must be inactive")
	}
}
