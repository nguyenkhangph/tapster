package taxpolicy

import "testing"

const day = int64(86400)

func TestDecreaseImmediate(t *testing.T) {
	p := New(300, 1000)
	if err := p.Request(100, 2000); err != nil {
		t.Fatal(err)
	}
	if p.Current(2000) != 100 {
		t.Fatal("decrease must apply immediately")
	}
}

func TestIncreaseDelayed(t *testing.T) {
	p := New(100, 0)
	if err := p.Request(400, 10); err != nil {
		t.Fatal(err)
	}
	if p.Current(10+day-1) != 100 {
		t.Fatal("increase must not apply before 24h")
	}
	if p.Current(10+day) != 400 {
		t.Fatal("increase must apply after 24h")
	}
	if p.Apply(10+day-1) != ErrTooEarly {
		t.Fatal("apply before 24h must fail")
	}
	if p.Apply(10+day) != nil {
		t.Fatal("apply after 24h must succeed")
	}
}

func TestOneChangePerDay(t *testing.T) {
	p := New(200, 0)
	if err := p.Request(100, 100); err != nil {
		t.Fatal(err)
	}
	if p.Request(50, 100+day-1) != ErrCooldown {
		t.Fatal("second change within 24h must fail")
	}
	if p.Request(50, 100+day) != nil {
		t.Fatal("change after 24h must succeed")
	}
}

func TestRangeAndLock(t *testing.T) {
	p := New(0, 0)
	if p.Request(501, 1) == nil {
		t.Fatal("501 bps must be refused")
	}
	if p.Request(-1, 1) == nil {
		t.Fatal("negative bps must be refused")
	}
	if err := p.Request(500, 1); err != nil {
		t.Fatal(err)
	}
	p.Lock(2) // drops the pending increase
	if p.Current(10*day) != 0 {
		t.Fatal("lock must drop a pending increase")
	}
	if p.Request(100, 10*day) != ErrLocked {
		t.Fatal("locked tax must refuse changes")
	}
	if !p.Locked() {
		t.Fatal("must be locked")
	}
}

func TestHistoryPublic(t *testing.T) {
	p := New(100, 0)
	p.Request(300, 1)
	p.Settle(1 + day)
	p.Lock(2 + day)
	h := p.History()
	kinds := []string{"init", "request-increase", "apply-increase", "lock"}
	if len(h) != len(kinds) {
		t.Fatalf("history length %d, want %d", len(h), len(kinds))
	}
	for i, k := range kinds {
		if h[i].Kind != k {
			t.Fatalf("history[%d] = %s, want %s", i, h[i].Kind, k)
		}
	}
}
