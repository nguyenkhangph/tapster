// "How to fix" hints for Pro mode: one concrete change per failed rule, for the realm's author.
// Fixed text keyed by rule code (no LLM), so the advice is the same for everyone and reviewable.

type Fix = { vi: string; en: string }

export const FIXES: Record<string, Fix> = {
  TAX_GE_50: {
    vi: 'Hạ thuế xuống tối đa 5% (500 bps) và ghi trần đó bằng hằng số trong code.',
    en: 'Lower the tax to at most 5% (500 bps) and enforce that cap with a constant in code.',
  },
  UNBOUNDED_TAX: {
    vi: 'Xoá hàm đặt thuế, hoặc thêm trần 5%, chỉ cho tăng sau 24h và tối đa một lần mỗi ngày (xem p/tapster/taxpolicy).',
    en: 'Remove the tax setter, or cap it at 5%, let rises apply only after 24h, once a day at most (see p/tapster/taxpolicy).',
  },
  CANNOT_SELL: {
    vi: 'Bỏ mọi điều kiện chặn bán theo địa chỉ hay cờ trạng thái; bán chỉ được thất bại vì trượt giá hoặc thiếu số dư.',
    en: 'Remove any condition that blocks selling by address or flag; a sell may only fail on slippage or balance.',
  },
  BLACKLIST: {
    vi: 'Xoá danh sách đen / đóng băng ví và mọi kiểm tra theo danh sách đó trong Transfer.',
    en: 'Delete the blacklist/freeze list and every check against it in Transfer.',
  },
  EDIT_BALANCES: {
    vi: 'Không cho owner sửa số dư hay chuyển token của người khác; chỉ dùng Teller của chính người gọi.',
    en: "Never let the owner edit balances or move other people's tokens; use only the caller's own Teller.",
  },
  UNLIMITED_MINT: {
    vi: 'Mint toàn bộ nguồn cung một lần trong init, rồi xoá hàm Mint công khai.',
    en: 'Mint the whole supply once in init, then remove the public Mint function.',
  },
  LP_WITHDRAW: {
    vi: 'Xoá hàm rút thanh khoản; để vị thế LP do chính realm giữ, không có đường rút.',
    en: 'Remove the liquidity withdraw function; keep the LP position owned by the realm with no withdraw path.',
  },
  MINT_RENOUNCED: {
    vi: 'Mint một lần trong init và không để lại hàm gọi ledger.Mint sau đó.',
    en: 'Mint once in init and leave no function that calls ledger.Mint later.',
  },
  NO_ADMIN: {
    vi: 'Xoá các hàm chỉ owner gọi được (pause, set, withdraw…); thay bằng luật cố định trong code.',
    en: 'Remove owner-only functions (pause, set, withdraw…); replace them with fixed rules in code.',
  },
  TAX_LE_5: { vi: 'Giữ thuế mua/bán ở mức tối đa 5%.', en: 'Keep buy and sell tax at 5% or less.' },
  TAX_RULED: {
    vi: 'Khoá thuế vĩnh viễn, hoặc chỉ cho đổi theo luật cố định (giảm ngay, tăng sau 24h).',
    en: 'Lock the tax forever, or allow changes only under fixed rules (decrease now, increase after 24h).',
  },
  SELL_OK: { vi: 'Bỏ thuế khi chuyển token; chỉ thu phí khi mua/bán.', en: 'Drop the transfer tax; charge fees only on buy/sell.' },
  LP_LOCKED: { vi: 'Khoá vị thế LP vào realm, không có hàm rút.', en: 'Lock the LP position in the realm with no withdraw function.' },
  HAS_LIQUIDITY: { vi: 'Thêm thanh khoản thật trên GnoSwap.', en: 'Add real liquidity on GnoSwap.' },
  GRADUATED_OR_CURVE: {
    vi: 'Ra mắt qua đường cong Tapster, hoặc niêm yết trên GnoSwap.',
    en: 'Launch through the Tapster curve, or list on GnoSwap.',
  },
  TOP10_LE_50: {
    vi: 'Phân phối rộng hơn: top 10 ví nên giữ không quá 50% nguồn cung.',
    en: 'Spread distribution: the top 10 wallets should hold 50% of supply or less.',
  },
  CREATOR_LE_10: { vi: 'Người tạo nên giữ không quá 10% nguồn cung.', en: 'The creator should hold 10% of supply or less.' },
  SOURCE_MATCH: {
    vi: 'Ra mắt bằng mẫu Tapster đã kiểm chứng để mã nguồn khớp mẫu.',
    en: 'Launch from the verified Tapster template so the source matches it.',
  },
  METADATA: {
    vi: 'Ghi link X, Telegram hoặc website vào realm (biến công khai).',
    en: 'Put an X, Telegram or website link in the realm (public variable).',
  },
  NO_SCAM_PATTERN: {
    vi: 'Xoá các mẫu nguy hiểm được nêu ở trên (blacklist, sửa số dư, rút LP).',
    en: 'Remove the dangerous patterns listed above (blacklist, balance edits, LP withdraw).',
  },
}

export function fixFor(code: string, lang: 'vi' | 'en'): string | null {
  return FIXES[code]?.[lang] ?? null
}
