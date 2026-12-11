// PKGPATH: gno.land/r/test/meta

// tokenmeta/v1: one profile per token, set once by its creator; display only.
package meta

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/tapster/launchpad/v3"
	"gno.land/r/tapster/tokenmeta/v1"
)

var (
	creator = testutils.TestAddress("creator")
	other   = testutils.TestAddress("other")
)

func check(name string, ok bool) {
	if ok {
		println(name + ": ok")
	} else {
		println(name + ": FAIL")
	}
}

func aborts(f func()) bool { return revive(f) != nil }

func main(cur realm) {
	h := strings.Repeat("ab", 32)
	img := "https://store1.public.blob.vercel-storage.com/tokens/" + h + ".webp"

	testing.SetRealm(testing.NewUserRealm(creator))
	launchpad.LaunchToken(cross(cur), "Moon Cat", "MCAT", img, "https://x.com/mooncat", "", "https://tapster.example", 200, 0, true)
	launchpad.LaunchToken(cross(cur), "Plain", "PLAIN", "", "", "", "", 0, 0, true)
	scoreBefore := launchpad.Score("MCAT").Score

	check("unknown symbol refused", aborts(func() { tokenmeta.SetMeta(cross(cur), "NOPE", "x", "") }))
	check("bad description refused", aborts(func() { tokenmeta.SetMeta(cross(cur), "MCAT", "see https://evil", "") }))
	check("bad hash refused", aborts(func() { tokenmeta.SetMeta(cross(cur), "MCAT", "ok", "XYZ") }))

	testing.SetRealm(testing.NewUserRealm(other))
	check("other wallet refused", aborts(func() { tokenmeta.SetMeta(cross(cur), "MCAT", "A cat (fake)", h) }))

	testing.SetRealm(testing.NewUserRealm(creator))
	tokenmeta.SetMeta(cross(cur), "MCAT", "A *cat* that likes beer! (and hops)", h)
	check("profile stored", tokenmeta.Has("MCAT") && tokenmeta.ImageSHA256("MCAT") == h)
	check("set only once", aborts(func() { tokenmeta.SetMeta(cross(cur), "MCAT", "changed", h) }))
	check("score unchanged", launchpad.Score("MCAT").Score == scoreBefore)

	card := tokenmeta.Card("MCAT")
	check("card has image", strings.Contains(card, `"image":"`+img+`"`))
	check("card has description", strings.Contains(card, `"description":"A *cat* that likes beer! (and hops)"`))
	check("card unknown is empty", tokenmeta.Card("NOPE") == "")
	check("card without meta", strings.Contains(tokenmeta.Card("PLAIN"), `"hasMeta":false`))

	board := tokenmeta.Board(0, 500)
	check("board newest first", strings.Index(board, `"symbol":"PLAIN"`) < strings.Index(board, `"symbol":"MCAT"`))
	check("board clamps limit", strings.HasPrefix(tokenmeta.Board(0, 1), `[{"symbol":"PLAIN"`) && strings.Count(tokenmeta.Board(0, 1), `"symbol"`) == 1)

	page := tokenmeta.Render("MCAT")
	check("page escapes markdown", strings.Contains(page, `A \*cat\* that likes beer\! \(and hops\)`))
	check("page embeds the upload image", strings.Contains(page, "!["+"MCAT]("+img+")"))
	check("page notes socials are display only", strings.Contains(page, "display only"))
	check("plain token page has no image", !strings.Contains(tokenmeta.Render("PLAIN"), "!["))
	check("board renders", strings.Contains(tokenmeta.Render(""), "$MCAT"))
}

// Output:
// unknown symbol refused: ok
// bad description refused: ok
// bad hash refused: ok
// other wallet refused: ok
// profile stored: ok
// set only once: ok
// score unchanged: ok
// card has image: ok
// card has description: ok
// card unknown is empty: ok
// card without meta: ok
// board newest first: ok
// board clamps limit: ok
// page escapes markdown: ok
// page embeds the upload image: ok
// page notes socials are display only: ok
// plain token page has no image: ok
// board renders: ok
