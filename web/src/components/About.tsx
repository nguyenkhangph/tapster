import { NETWORK } from '../lib/network'
import type { Lang } from '../i18n'
import { TAPSTER, gnowebLink } from '../lib/gno'
import { gnowebToken, liveTokens } from '../lib/live'

const REPO = 'https://github.com/nguyenkhangph/tapster'

const rows = {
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
  en: [['Owner', 25], ['Liquidity / LP', 25], ['Tax & trading', 20], ['Holders', 15], ['Code & transparency', 15]],
} as const

export function About({ lang }: { lang: Lang }) {
  return (
    <section className="about" aria-labelledby="about-h">
      <h2 id="about-h">{'What Tapster is'}</h2>
        <div className="intro">
          <p>Tapster is a token launchpad on Gno.land where scam tokens cannot be made. Every token comes from one verified template: no blacklist, no sell block, no extra minting, and a capped creator tax.</p>
          <p>Price follows a bonding curve. When the curve fills, the token graduates to GnoSwap on its own, with liquidity locked for good.</p>
          <p>The checker scores any realm out of 100, and an on-chain registry lets other dApps ask "is this token safe?" with one call.</p>
        </div>

      <h3>{'The rules'}</h3>
      <table className="rules">
        <tbody>
          {rows[lang].map(([k, v]) => (
            <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
          ))}
        </tbody>
      </table>

      <h3>{'The 100-point score'}</h3>
      <p>
        {'Any critical issue means HONEYPOT, 0 points, never ✓. Otherwise points are added across five groups. 80+: ✓ Tapster Verified. 70–79: Basic pass.'}
      </p>
      <ul className="legend">
        <li className="v-VERIFIED"><strong>✓ Tapster Verified</strong> 80–100</li>
        <li className="v-BASIC"><strong>{'Basic pass'}</strong> 70–79</li>
        <li className="v-UNRATED"><strong>{'Not rated'}</strong> 0–69</li>
        <li className="v-HONEYPOT"><strong>HONEYPOT</strong> {'critical issue'}</li>
      </ul>
      <table className="rules">
        <tbody>
          {scoreRows[lang].map(([k, v]) => (
            <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
          ))}
        </tbody>
      </table>

      <h3>{'Code and on-chain'}</h3>
      <ul className="links">
        <li><a href={REPO} target="_blank" rel="noreferrer">GitHub: nguyenkhangph/tapster</a></li>
        {TAPSTER.launchpad ? (
          <li><a href={gnowebLink(TAPSTER.launchpad)} target="_blank" rel="noreferrer">gnoweb: launchpad</a></li>
        ) : (
          <li>{`Realms are not deployed on ${NETWORK.name} yet.`}</li>
        )}
        {/* B20: each token links to the launchpad version it lives on (lib/live.ts). */}
        {liveTokens().map((tk) => (
          <li key={tk.key}>
            <a href={gnowebToken(tk)} target="_blank" rel="noreferrer">
              ${tk.symbol} ({tk.version}){tk.note === 'graduated' ? ' · graduated to GnoSwap' : ''}
            </a>
          </li>
        ))}
        {TAPSTER.registry && (
          <li><a href={gnowebLink(TAPSTER.registry)} target="_blank" rel="noreferrer">gnoweb: registry</a></li>
        )}
      </ul>
      <p className="fine">{'A score is not investment advice.'}</p>
    </section>
  )
}
