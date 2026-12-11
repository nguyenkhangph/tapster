package tokenmeta

import (
	"strings"
	"testing"
)

func TestValidDescription(t *testing.T) {
	ok := []string{"", "A cat that likes beer.", "Mèo uống bia 🍺", strings.Repeat("a", 256), strings.Repeat("é", 256)}
	for _, s := range ok {
		if !validDescription(s) {
			t.Errorf("%q should be valid", s)
		}
	}
	bad := []string{
		strings.Repeat("a", 257),       // 257 code points
		strings.Repeat("🍺", 200),       // 800 bytes > 768
		"line\nbreak", "tab\there", "see https://x", "visit www.x.com", "join t.me/x", "[a](b)", "<b>", "a`b", "a\\b",
		"JAVASCRIPT:alert(1)", "data:text/html,x", "\xff\xfe",
	}
	for _, s := range bad {
		if validDescription(s) {
			t.Errorf("%q should be refused", s)
		}
	}
}

func TestValidSHA256(t *testing.T) {
	h := strings.Repeat("ab", 32)
	if !validSHA256("") || !validSHA256(h) {
		t.Error("empty and 64 hex must be valid")
	}
	for _, s := range []string{h[:63], h + "0", strings.ToUpper(h), strings.Repeat("g", 64)} {
		if validSHA256(s) {
			t.Errorf("%q should be refused", s)
		}
	}
}

func TestImageURL(t *testing.T) {
	h := strings.Repeat("0f", 32)
	good := "https://abc-123.public.blob.vercel-storage.com/tokens/" + h + ".webp"
	if !validImageURL(good) || !validImageURL(strings.Replace(good, ".webp", ".png", 1)) {
		t.Error("upload URLs must be valid")
	}
	bad := []string{
		"http://abc.public.blob.vercel-storage.com/tokens/" + h + ".webp",
		"https://evil.com/tokens/" + h + ".webp",
		"https://abc.public.blob.vercel-storage.com.evil.com/tokens/" + h + ".webp",
		"https://abc.public.blob.vercel-storage.com/other/" + h + ".webp",
		"https://abc.public.blob.vercel-storage.com/tokens/" + h + ".svg",
		"https://abc.public.blob.vercel-storage.com/tokens/" + h[:10] + ".webp",
		"javascript:alert(1)",
		"https://ABC.public.blob.vercel-storage.com/tokens/" + h + ".webp",
	}
	for _, u := range bad {
		if validImageURL(u) {
			t.Errorf("%q should be refused", u)
		}
	}
	if imageFor(good, h) != good || imageFor(good, strings.Repeat("1", 64)) != "" {
		t.Error("imageFor must check the recorded hash")
	}
}

func TestJSONAndMarkdownEscaping(t *testing.T) {
	if got := jsonStr("a\"b\\c\u0001é"); got != `"a\"b\\c\u0001é"` {
		t.Errorf("jsonStr: %s", got)
	}
	if got := mdEscape("*a_b|c#d!(e)~"); got != `\*a\_b\|c\#d\!\(e\)\~` {
		t.Errorf("mdEscape: %s", got)
	}
}
