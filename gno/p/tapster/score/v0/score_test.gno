package score

import "testing"

func clean() Input {
	return Input{
		BuyTaxBps: 200, SellTaxBps: 200, CanSell: true,
		MintRenounced: true, NoDangerousAdmin: true, CreatorPublic: true,
		LPLocked: true, HasLiquidity: true, GraduatedOrCurve: true,
		TaxLockedOrRuled: true, NoTransferTax: true,
		Top10Bps: 3000, CreatorBps: 500,
		SourceMatchesBlock: true, MetadataOnChain: true, NoScamPattern: true,
	}
}

func TestCleanTokenIs100(t *testing.T) {
	r := Evaluate(clean())
	if r.Score != 100 || r.Label != LabelVerified {
		t.Fatalf("clean token: %s", r.Summary())
	}
}

func TestEachCriticalIsHoneypot(t *testing.T) {
	cases := map[string]func(*Input){
		"tax50":     func(i *Input) { i.SellTaxBps = 5000 },
		"tax100":    func(i *Input) { i.BuyTaxBps = 10000 },
		"nosell":    func(i *Input) { i.CanSell = false },
		"whitelist": func(i *Input) { i.SellWhitelistOnly = true },
		"unbounded": func(i *Input) { i.OwnerUnboundedTax = true },
		"blacklist": func(i *Input) { i.HasBlacklistOrFreeze = true },
		"balances":  func(i *Input) { i.OwnerCanEditBalances = true },
		"mint":      func(i *Input) { i.OwnerUnlimitedMint = true },
		"lp":        func(i *Input) { i.HasLPWithdraw = true },
	}
	for name, mut := range cases {
		in := clean()
		mut(&in)
		r := Evaluate(in)
		if r.Score != 0 || r.Label != LabelHoneypot {
			t.Errorf("%s: expected HONEYPOT 0, got %s", name, r.Summary())
		}
	}
}

func TestTax49IsNotHoneypot(t *testing.T) {
	in := clean()
	in.SellTaxBps = 4999
	r := Evaluate(in)
	if r.Label == LabelHoneypot {
		t.Fatal("49.99% tax is a minor issue, not honeypot")
	}
	if r.Score != 90 {
		t.Fatalf("expected 90 (lost TAX_LE_5), got %d", r.Score)
	}
}

func TestBoundaries(t *testing.T) {
	cases := []struct {
		score int
		want  string
	}{{100, LabelVerified}, {80, LabelVerified}, {79, LabelBasic}, {70, LabelBasic}, {69, LabelNone}, {0, LabelNone}}
	for _, c := range cases {
		if got := LabelFor(c.score, false); got != c.want {
			t.Errorf("LabelFor(%d) = %s, want %s", c.score, got, c.want)
		}
	}
	if LabelFor(100, true) != LabelHoneypot {
		t.Fatal("critical must always be HONEYPOT")
	}
}

func TestMinorIssuesDeduct(t *testing.T) {
	in := clean()
	in.LPLocked = false // -15
	in.Top10Bps = 9000  // -8
	r := Evaluate(in)
	if r.Score != 77 || r.Label != LabelBasic {
		t.Fatalf("expected BASIC 77, got %s", r.Summary())
	}
}

func TestDeterministic(t *testing.T) {
	a, b := Evaluate(clean()), Evaluate(clean())
	if a.Score != b.Score || len(a.Findings) != len(b.Findings) {
		t.Fatal("evaluation must be deterministic")
	}
}
