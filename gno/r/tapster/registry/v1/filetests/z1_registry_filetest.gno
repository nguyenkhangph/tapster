// PKGPATH: gno.land/r/test/regflow

package regflow

import (
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/tapster/registry/v1"
)

func check(name string, ok bool) {
	if ok {
		println(name + ": ok")
	} else {
		println(name + ": FAIL")
	}
}

func main(cur realm) {
	scanner := registry.Scanner()
	mallory := testutils.TestAddress("mallory")

	testing.SetRealm(testing.NewUserRealm(mallory))
	check("non-scanner cannot attest", revive(func() {
		registry.RecordAttestation(cross(cur), "gno.land/r/x/good", "h1", 95, false, "score-v0.1", "", 1)
	}) != nil)
	registry.SubmitForScan(cross(cur), "gno.land/r/x/good")

	testing.SetRealm(testing.NewUserRealm(scanner))
	println("DEBUG scanner=", scanner.String(), "mallory=", mallory.String())
	registry.RecordAttestation(cross(cur), "gno.land/r/x/good", "h1", 95, false, "score-v0.1", "", 1)
	registry.RecordAttestation(cross(cur), "gno.land/r/x/basic", "h2", 75, false, "score-v0.1", "LP_LOCKED", 1)
	registry.RecordAttestation(cross(cur), "gno.land/r/x/bad", "h3", 99, true, "score-v0.1", "CANNOT_SELL", 1)

	check("good verified", registry.IsVerified("gno.land/r/x/good"))
	check("hash pinned", registry.IsVerifiedHash("gno.land/r/x/good", "h1") && !registry.IsVerifiedHash("gno.land/r/x/good", "h9"))
	s, l := registry.Score("gno.land/r/x/basic")
	check("70-79 is basic, not verified", s == 75 && l == "BASIC" && !registry.IsVerified("gno.land/r/x/basic"))
	s, l = registry.Score("gno.land/r/x/bad")
	check("critical forces honeypot 0", s == 0 && l == "HONEYPOT" && !registry.IsVerified("gno.land/r/x/bad"))

	registry.Revoke(cross(cur), "gno.land/r/x/good", "code hash changed")
	check("revoked loses badge", !registry.IsVerified("gno.land/r/x/good"))
	check("unknown is unrated", !registry.IsVerified("gno.land/r/x/none"))
}

// Output:
// non-scanner cannot attest: ok
// good verified: ok
// hash pinned: ok
// 70-79 is basic, not verified: ok
// critical forces honeypot 0: ok
// revoked loses badge: ok
// unknown is unrated: ok
