// "How to fix" hints for Pro mode: one concrete change per failed rule, for the realm's author.
// Fixed text keyed by rule code (no LLM), so the advice is the same for everyone and reviewable.

type Fix = { en: string }

export const FIXES: Record<string, Fix> = {
  TAX_GE_50: { en: 'Lower the tax to at most 5% (500 bps) and enforce that cap with a constant in code.' },
  UNBOUNDED_TAX: { en: 'Remove the tax setter, or cap it at 5%, let rises apply only after 24h, once a day at most (see p/tapster/taxpolicy).' },
  CANNOT_SELL: { en: 'Remove any condition that blocks selling by address or flag; a sell may only fail on slippage or balance.' },
  BLACKLIST: { en: 'Delete the blacklist/freeze list and every check against it in Transfer.' },
  EDIT_BALANCES: { en: "Never let the owner edit balances or move other people's tokens; use only the caller's own Teller." },
  UNLIMITED_MINT: { en: 'Mint the whole supply once in init, then remove the public Mint function.' },
  LP_WITHDRAW: { en: 'Remove the liquidity withdraw function; keep the LP position owned by the realm with no withdraw path.' },
  MINT_RENOUNCED: { en: 'Mint once in init and leave no function that calls ledger.Mint later.' },
  NO_ADMIN: { en: 'Remove owner-only functions (pause, set, withdraw…); replace them with fixed rules in code.' },
  TAX_LE_5: { en: 'Keep buy and sell tax at 5% or less.' },
  TAX_RULED: { en: 'Lock the tax forever, or allow changes only under fixed rules (decrease now, increase after 24h).' },
  SELL_OK: { en: 'Drop the transfer tax; charge fees only on buy/sell.' },
  LP_LOCKED: { en: 'Lock the LP position in the realm with no withdraw function.' },
  HAS_LIQUIDITY: { en: 'Add real liquidity on GnoSwap.' },
  GRADUATED_OR_CURVE: { en: 'Launch through the Tapster curve, or list on GnoSwap.' },
  TOP10_LE_50: { en: 'Spread distribution: the top 10 wallets should hold 50% of supply or less.' },
  CREATOR_LE_10: { en: 'The creator should hold 10% of supply or less.' },
  SOURCE_MATCH: { en: 'Launch from the verified Tapster template so the source matches it.' },
  METADATA: { en: 'Put an X, Telegram or website link in the realm (public variable).' },
  NO_SCAM_PATTERN: { en: 'Remove the dangerous patterns listed above (blacklist, balance edits, LP withdraw).' },
}

export function fixFor(code: string, lang: 'en' = 'en'): string | null {
  return FIXES[code]?.[lang] ?? null
}
