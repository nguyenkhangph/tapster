package mooncat

import (
	"strings"
	"testing"
)

func TestRenderWarns(t *testing.T) {
	if !strings.Contains(Render(""), "DANGEROUS SAMPLE") {
		t.Fatal("sample must be clearly labelled")
	}
}
