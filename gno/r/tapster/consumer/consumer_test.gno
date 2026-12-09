package consumer

import (
	"strings"
	"testing"
)

func TestBadgeUnscanned(t *testing.T) {
	if !strings.Contains(Badge("gno.land/r/x/unknown"), "Not scanned") {
		t.Fatal("unknown token must show 'Not scanned'")
	}
	if !strings.Contains(Render("gno.land/r/x/unknown"), "Not scanned") {
		t.Fatal("render must include the badge")
	}
}
