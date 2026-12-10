import type { Lang } from '../i18n'
import { TAPSTER, gnowebLink } from '../lib/gno'

const REPO = 'https://github.com/nguyenkhangph/tapster'

const rows = {
  vi: [
    ['Phí nền tảng', '1% mỗi lệnh mua/bán trên đường cong'],
    ['Thuế người tạo', '0–5%, cho phép số thập phân; tổng tối đa 6%'],
    ['Đổi thuế', 'Giảm có hiệu lực ngay; tăng chờ 24 giờ; tối đa 1 lần/ngày; lịch sử công khai'],
    ['Khoá thuế', 'Người tạo khoá được vĩnh viễn; tự khoá khi tốt nghiệp'],
    ['Chống bắn tỉa', '2 khối (~7,6 giây): người khác mua chịu 99%, tiền này khoá vĩnh viễn, không về người tạo'],
    ['Chuyển token', 'Không có phí. Token là GRC20 chuẩn để GnoSwap dùng được'],
    ['Bị cấm', 'Honeypot, chặn bán, blacklist, tạm dừng, thu hồi token, thuế chuyển khoản'],
    ['Tốt nghiệp', 'Pool GnoSwap bậc 1%, WUGNOT, giá mở = giá cuối đường cong, LP khoá nhưng vẫn thu phí'],
  ],
  en: [
    ['Platform fee', '1% on every buy/sell on the curve'],
    ['Creator tax', '0–5%, decimals allowed; 6% total cap'],
    ['Tax changes', 'Decrease applies now; increase waits 24h; one change per day; public history'],
    ['Tax lock', 'Creator can lock it forever; locks automatically at graduation'],
    ['Anti-snipe', '2 blocks (~7.6 s): other buyers pay 99%, locked forever, never paid to the creator'],
    ['Transfers', 'No fee. Tokens are standard GRC20 so GnoSwap can trade them'],
    ['Never allowed', 'Honeypot, sell block, blacklist, pause, clawback, transfer tax'],
    ['Graduation', 'GnoSwap 1% pool, WUGNOT, opens at the final curve price, LP locked but keeps earning fees'],
  ],
}

const scoreRows = [
  ['Owner', 25], ['Liquidity / LP', 25], ['Tax & trading', 20], ['Holders', 15], ['Code & transparency', 15],
] as const

export function About({ lang }: { lang: Lang }) {
  return (
    <section className="about" aria-labelledby="about-h">
      <h2 id="about-h">{lang === 'vi' ? 'Luật chơi' : 'The rules'}</h2>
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
      <table className="rules">
        <tbody>
          {scoreRows.map(([k, v]) => (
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
        {TAPSTER.launchpad && (
          <li><a href={gnowebLink(TAPSTER.launchpad, 'token/TAPX')} target="_blank" rel="noreferrer">{lang === 'vi' ? 'Token đã tốt nghiệp GnoSwap: $TAPX' : 'Token graduated to GnoSwap: $TAPX'}</a></li>
        )}
        {TAPSTER.registry && (
          <li><a href={gnowebLink(TAPSTER.registry)} target="_blank" rel="noreferrer">gnoweb: registry</a></li>
        )}
      </ul>
      <p className="fine">{lang === 'vi' ? 'Điểm không phải lời khuyên đầu tư.' : 'A score is not investment advice.'}</p>
    </section>
  )
}
