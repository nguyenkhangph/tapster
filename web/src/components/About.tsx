import type { Lang } from '../i18n'
import { TAPSTER, gnowebLink } from '../lib/gno'
import { gnowebToken, liveTokens } from '../lib/live'

const REPO = 'https://github.com/nguyenkhangph/tapster'

const rows = {
  vi: [
    ['Phí nền tảng', '1% mỗi lệnh mua/bán trên đường cong'],
    ['Thuế người tạo', 'Tối đa 5%, cho phép số thập phân. Cộng phí nền tảng 1%, tổng tối đa 6%'],
    ['Đổi thuế', 'Giảm có hiệu lực ngay; tăng chờ 24 giờ; tối đa 1 lần/ngày; lịch sử công khai'],
    ['Khoá thuế', 'Người tạo khoá được vĩnh viễn; tự khoá khi tốt nghiệp'],
    ['Chống bắn tỉa', '2 khối (~7,6 giây): người khác mua chịu 99%, tiền này khoá vĩnh viễn, không về người tạo'],
    ['Chuyển token', 'Không có phí. Token là GRC20 chuẩn để GnoSwap dùng được'],
    ['Bị cấm', 'Honeypot, chặn bán, blacklist, tạm dừng, thu hồi token, thuế chuyển khoản'],
    ['Tốt nghiệp', 'Pool GnoSwap bậc 1%, WUGNOT, giá mở = giá cuối đường cong, LP khoá nhưng vẫn thu phí'],
  ],
  en: [
    ['Platform fee', '1% on every buy/sell on the curve'],
    ['Creator tax', 'Up to 5%, decimals allowed. With the 1% platform fee, 6% total at most'],
    ['Tax changes', 'Decrease applies now; increase waits 24h; one change per day; public history'],
    ['Tax lock', 'Creator can lock it forever; locks automatically at graduation'],
    ['Anti-snipe', '2 blocks (~7.6 s): other buyers pay 99%, locked forever, never paid to the creator'],
    ['Transfers', 'No fee. Tokens are standard GRC20 so GnoSwap can trade them'],
    ['Never allowed', 'Honeypot, sell block, blacklist, pause, clawback, transfer tax'],
    ['Graduation', 'GnoSwap 1% pool, WUGNOT, opens at the final curve price, LP locked but keeps earning fees'],
  ],
}

const scoreRows = {
  vi: [['Quyền owner', 25], ['Thanh khoản / LP', 25], ['Thuế và giao dịch', 20], ['Holder', 15], ['Mã nguồn và minh bạch', 15]],
  en: [['Owner', 25], ['Liquidity / LP', 25], ['Tax & trading', 20], ['Holders', 15], ['Code & transparency', 15]],
} as const

export function About({ lang }: { lang: Lang }) {
  return (
    <section className="about" aria-labelledby="about-h">
      <h2 id="about-h">{lang === 'vi' ? 'Tapster là gì' : 'What Tapster is'}</h2>
      {lang === 'vi' ? (
        <div className="intro">
          <p>Tapster là launchpad token trên Gno.land, nơi token lừa đảo không thể được tạo ra. Mọi token ra đời từ cùng một mẫu đã kiểm chứng: không blacklist, không chặn bán, không mint thêm, thuế người tạo có trần.</p>
          <p>Giá đi theo một đường cong bonding. Khi đường cong đầy, token tự tốt nghiệp sang GnoSwap với thanh khoản bị khoá vĩnh viễn.</p>
          <p>Trang Kiểm tra token chấm điểm bất kỳ realm nào trên thang 100 điểm, và registry on-chain cho các dApp khác hỏi "token này có an toàn không" chỉ bằng một lệnh gọi.</p>
        </div>
      ) : (
        <div className="intro">
          <p>Tapster is a token launchpad on Gno.land where scam tokens cannot be made. Every token comes from one verified template: no blacklist, no sell block, no extra minting, and a capped creator tax.</p>
          <p>Price follows a bonding curve. When the curve fills, the token graduates to GnoSwap on its own, with liquidity locked for good.</p>
          <p>The checker scores any realm out of 100, and an on-chain registry lets other dApps ask "is this token safe?" with one call.</p>
        </div>
      )}

      <h3>{lang === 'vi' ? 'Luật chơi' : 'The rules'}</h3>
      <table className="rules">
        <tbody>
          {rows[lang].map(([k, v]) => (
            <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
          ))}
        </tbody>
      </table>

      <h3>{lang === 'vi' ? 'Thang 100 điểm' : 'The 100-point score'}</h3>
      <p>
        {lang === 'vi'
          ? 'Có một lỗi chí mạng là HONEYPOT, 0 điểm, không bao giờ có ✓. Không có lỗi chí mạng thì cộng điểm theo 5 nhóm. Từ 80 điểm: ✓ Tapster Verified. 70–79: Đạt cơ bản.'
          : 'Any critical issue means HONEYPOT, 0 points, never ✓. Otherwise points are added across five groups. 80+: ✓ Tapster Verified. 70–79: Basic pass.'}
      </p>
      <ul className="legend">
        <li className="v-VERIFIED"><strong>✓ Tapster Verified</strong> 80–100</li>
        <li className="v-BASIC"><strong>{lang === 'vi' ? 'Đạt cơ bản' : 'Basic pass'}</strong> 70–79</li>
        <li className="v-UNRATED"><strong>{lang === 'vi' ? 'Chưa đạt' : 'Not rated'}</strong> 0–69</li>
        <li className="v-HONEYPOT"><strong>HONEYPOT</strong> {lang === 'vi' ? 'lỗi chí mạng' : 'critical issue'}</li>
      </ul>
      <table className="rules">
        <tbody>
          {scoreRows[lang].map(([k, v]) => (
            <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
          ))}
        </tbody>
      </table>

      <h3>{lang === 'vi' ? 'Mã nguồn và on-chain' : 'Code and on-chain'}</h3>
      <ul className="links">
        <li><a href={REPO} target="_blank" rel="noreferrer">GitHub: nguyenkhangph/tapster</a></li>
        {TAPSTER.launchpad ? (
          <li><a href={gnowebLink(TAPSTER.launchpad)} target="_blank" rel="noreferrer">gnoweb: launchpad</a></li>
        ) : (
          <li>{lang === 'vi' ? 'Realm chưa deploy lên Onyx.' : 'Realms are not deployed on Onyx yet.'}</li>
        )}
        {/* B20: each token links to the launchpad version it lives on (lib/live.ts). */}
        {liveTokens().map((tk) => (
          <li key={tk.key}>
            <a href={gnowebToken(tk)} target="_blank" rel="noreferrer">
              ${tk.symbol} ({tk.version}){tk.note === 'graduated' ? (lang === 'vi' ? ' · đã tốt nghiệp lên GnoSwap' : ' · graduated to GnoSwap') : ''}
            </a>
          </li>
        ))}
        {TAPSTER.registry && (
          <li><a href={gnowebLink(TAPSTER.registry)} target="_blank" rel="noreferrer">gnoweb: registry</a></li>
        )}
      </ul>
      <p className="fine">{lang === 'vi' ? 'Điểm không phải lời khuyên đầu tư.' : 'A score is not investment advice.'}</p>
    </section>
  )
}
