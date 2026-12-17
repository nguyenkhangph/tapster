// Graduation proof (Onyx testnet) and the mainnet registry line: real, labelled records.
import { useEffect, useState } from 'react'
import { qeval, qevalValue, TAPSTER } from '../lib/gno'
import { IS_MAINNET, READ_ONLY } from '../lib/network'

const GRAD_TX = '8b1f1db2f4d328d2ffd4eb8bbcebfd1f75a83e6d3c432003700602075a45001b'
const ONYX_TAPX = 'https://onyx.testnets.gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2:token/TAPX'

/** $TAPX's GnoSwap graduation on Onyx (launchpad/v2), from docs/verification-log.md. */
export function GraduationProof() {
  return (
    <aside className="proof-card" aria-labelledby="grad-proof-h">
      <h3 id="grad-proof-h">Graduation proof: $TAPX graduated to GnoSwap on the Onyx testnet <span className="tag-testnet">TESTNET</span></h3>
      <ul>
        <li>Block 1,747,176, one atomic <code>Graduate</code> transaction (launchpad/v2).</li>
        <li>176.98 WUGNOT locked in the pool as liquidity; GnoSwap position #19 is owned by the realm (no withdraw path).</li>
        <li>23.79 M unused LP tokens burned (never minted).</li>
        <li>100 GNS pool fee paid 2.020203 GNOT from the fee pot and 23.016902 GNOT from the bonding fund (D27).</li>
      </ul>
      <p className="fine">
        <a href={`https://gnoscope.com/tx/${GRAD_TX}?network=onyx`} target="_blank" rel="noreferrer">Graduation tx on gnoscope</a>
        {' · '}<a href={ONYX_TAPX} target="_blank" rel="noreferrer">$TAPX on Onyx gnoweb</a>
        {' · '}<a href="?net=onyx#/token/v2/TAPX">Open it here (Onyx, read-only)</a>
      </p>
      {IS_MAINNET && !READ_ONLY && (
        <p className="fine">
          Mainnet launches use the real mainnet-v1 curve: the bonding fund is full at ≈ 219,124 GNOT (FDV ≈ 1,059,112 GNOT). launchpad/v3
          refuses demo-v1 on gnoland-1, as one refused mainnet attempt showed. The 50 GNOT hackathon grant cannot fill that fund, so the full
          graduation was run and proven on Onyx with the small testnet curve.
        </p>
      )}
    </aside>
  )
}

/** "Registry (on-chain): ✓ attested 100/100" read live from registry/v1. */
export function RegistryLine({ pkgPath, tx }: { pkgPath: string; tx?: string }) {
  const [v, setV] = useState<{ ok: boolean; score: string } | null | 'none'>(null)
  useEffect(() => {
    let gone = false
    ;(async () => {
      try {
        const [ok, score] = await Promise.all([
          qeval(TAPSTER.registry, `IsVerified("${pkgPath}")`).then(qevalValue),
          qeval(TAPSTER.registry, `Score("${pkgPath}")`).then(qevalValue),
        ])
        if (!gone) setV(ok === 'true' || Number(score) > 0 ? { ok: ok === 'true', score } : 'none')
      } catch {
        if (!gone) setV('none')
      }
    })()
    return () => { gone = true }
  }, [pkgPath])
  if (v == null) return null
  if (v === 'none') return <p className="registry-line muted">Registry (on-chain): no attestation recorded yet.</p>
  return (
    <p className="registry-line">
      {'Registry (on-chain): '}{v.ok ? '✓ attested' : 'attested'} {v.score}/100
      {tx && <> · <a href={`https://gnoscope.com/tx/${tx}`} target="_blank" rel="noreferrer">tx {tx.slice(0, 8)}…</a></>}
    </p>
  )
}
