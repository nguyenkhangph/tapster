// Sample token sources so the scanner can be tried without a deployed token.
// They are labelled as samples everywhere in the UI ("mẫu để demo").

import type { SourceFile } from './analyzer'

export type Sample = { id: string; pkgPath: string; title: { vi: string; en: string }; files: SourceFile[] }

const cleanToken = `package cleancoin

import (
	"gno.land/p/nt/grc20/v0"
	"gno.land/r/nt/grc20reg/v0"
)

var (
	Token   *grc20.Token
	ledger  *grc20.PrivateLedger
	Website = "https://cleancoin.example"
)

// Fixed supply minted once at deployment; no exported Mint.
func init(cur realm) {
	Token, ledger = grc20.NewToken("Clean Coin", "CLEAN", 6, 0, cur)
	ledger.Mint(cur.Previous().Address(), 1_000_000_000_000_000)
	grc20reg.Register(cross(cur), Token, "")
}

func Transfer(cur realm, to address, amount int64) {
	checkErr(ledger.CallerTeller().Transfer(0, cur, to, amount))
}

func BalanceOf(owner address) int64 { return Token.BalanceOf(owner) }

func checkErr(err error) {
	if err != nil {
		panic(err)
	}
}
`

const honeypot = `package mooncat

import "gno.land/p/nt/grc20/v0"

var (
	Token     *grc20.Token
	ledger    *grc20.PrivateLedger
	owner     address
	sellTax   = 99
	blacklist = map[address]bool{}
)

func Mint(cur realm, to address, amount int64) {
	if cur.Previous().Address() != owner {
		panic("only owner")
	}
	ledger.Mint(to, amount)
}

func SetSellTax(cur realm, v int) {
	if cur.Previous().Address() != owner {
		panic("only owner")
	}
	sellTax = v
}

func BlacklistWallet(cur realm, who address) {
	if cur.Previous().Address() != owner {
		panic("only owner")
	}
	blacklist[who] = true
}

func Transfer(cur realm, to address, amount int64) {
	from := cur.Previous().Address()
	if blacklist[from] {
		panic("blocked")
	}
	fee := amount * int64(sellTax) / 100
	ledger.Transfer(from, owner, fee)
	ledger.Transfer(from, to, amount-fee)
}
`

const basicToken = `package halfway

import "gno.land/p/nt/grc20/v0"

var (
	Token  *grc20.Token
	ledger *grc20.PrivateLedger
	owner  address
	buyTaxBps = 300
)

// Owner can change the tax, but only up to 5%.
func SetBuyTax(cur realm, bps int) {
	if cur.Previous().Address() != owner {
		panic("only owner")
	}
	if bps > 500 {
		panic("max 5%")
	}
	buyTaxBps = bps
}

func Transfer(cur realm, to address, amount int64) {
	ledger.Transfer(cur.Previous().Address(), to, amount)
}
`

export const SAMPLES: Sample[] = [
  {
    id: 'clean',
    pkgPath: 'sample/cleancoin',
    title: { vi: 'Token sạch (mẫu)', en: 'Clean token (sample)' },
    files: [{ name: 'cleancoin.gno', body: cleanToken }],
  },
  {
    id: 'honeypot',
    pkgPath: 'sample/mooncat',
    title: { vi: 'Token honeypot (mẫu)', en: 'Honeypot token (sample)' },
    files: [{ name: 'mooncat.gno', body: honeypot }],
  },
  {
    id: 'basic',
    pkgPath: 'sample/halfway',
    title: { vi: 'Token có owner (mẫu)', en: 'Owner-controlled token (sample)' },
    files: [{ name: 'halfway.gno', body: basicToken }],
  },
]
