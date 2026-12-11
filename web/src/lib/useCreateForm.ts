// State and rules of the create form, shared by the Newbie (3 steps) and Pro (one page)
// views. Create.tsx owns one instance, so switching Newbie ↔ Pro keeps what was typed.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '../i18n'
import { t } from '../i18n'
import { connectOnyx, launchCalls, signAndSend, walletError, type Call } from './adena'
import { realmAddress } from './address'
import { runAgent } from './agent'
import { DEMO_V1, buyQuote, feeSplit, firstBuyPct, grossToFill } from './curve'
import { TAPSTER, freeSymbol, symbolTaken } from './gno'
import { ImageError, processImage, uploadImage, type Fit, type Processed } from './image'
import { FIELD_LABEL, FIELD_ORDER, parseCreateForm, type Field, type Msg } from './tokenmeta'

export type ImgState =
  | { s: 'none' }
  | { s: 'busy'; preview?: string }
  | { s: 'done'; preview: string; url: string; sha256: string; bytes: number; gif: boolean }
  | { s: 'error'; preview?: string; msg: Msg; processed?: Processed }

const OOPS: Msg = { vi: 'Không xử lý được ảnh.', en: 'Could not process the image.' }

export function useCreateForm(lang: Lang) {
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [description, setDescription] = useState('')
  const [x, setX] = useState('')
  const [telegram, setTelegram] = useState('')
  const [website, setWebsite] = useState('')
  const [taxPct, setTaxPct] = useState(2)
  const [firstBuy, setFirstBuy] = useState('1')
  const [img, setImg] = useState<ImgState>({ s: 'none' })
  const [fit, setFit] = useState<Fit>('cover')
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [submitTried, setSubmitTried] = useState(false)
  const [addr, setAddr] = useState('')
  const [lpAddr, setLpAddr] = useState('')
  const [tx, setTx] = useState<{ ok: boolean; text: string; hash?: string; retry?: boolean } | null>(null)
  const [signing, setSigning] = useState(false)

  const deployed = !!TAPSTER.launchpad
  const launchpadPath = TAPSTER.launchpad || 'gno.land/r/<your-g1-address>/tapster/launchpad/v1'
  useEffect(() => {
    if (deployed) realmAddress(TAPSTER.launchpad).then(setLpAddr)
  }, [deployed])

  const taxBps = Number.isFinite(taxPct) ? Math.round(taxPct * 100) : 0
  /** B05: one buy may not overfill the demo-v1 curve (≈ 202.02 GNOT at 0% tax, 212.77 at 5%). */
  const maxFirstBuy = useMemo(() => grossToFill(DEMO_V1, BigInt(taxBps)), [taxBps])

  const parsed = useMemo(() => parseCreateForm(
    {
      name, symbol, description, x, telegram, website, taxPct, firstBuy,
      imageUrl: img.s === 'done' ? img.url : '', imageSha256: img.s === 'done' ? img.sha256 : '',
    },
    { maxFirstBuyUgnot: maxFirstBuy, firstBuyPct: (g, bps) => firstBuyPct(DEMO_V1, g, bps) },
  ), [name, symbol, description, x, telegram, website, taxPct, firstBuy, img, maxFirstBuy])
  const v = parsed.values

  const quote = useMemo(() => {
    if (parsed.errors.firstBuy || v.devBuyUgnot <= 0n) return null
    try {
      const { tokensOut } = buyQuote(DEMO_V1, 0n, feeSplit(v.devBuyUgnot, BigInt(v.taxBps)).net)
      return { tokens: tokensOut, pct: Number((tokensOut * 10_000n) / DEMO_V1.supply) / 100 }
    } catch {
      return null
    }
  }, [parsed.errors.firstBuy, v.devBuyUgnot, v.taxBps])

  const calls: Call[] = useMemo(() => {
    const c = launchCalls(launchpadPath, lpAddr || '<launchpad-realm-address>', {
      name: v.name, symbol: v.symbol, image: v.imageUrl, x: v.x, telegram: v.telegram, website: v.website,
      taxBps: v.taxBps, devBuyUgnot: v.devBuyUgnot, demo: true,
    })
    // tokenmeta/v1: description + image hash, last message of the same signature (creator only, once).
    if (TAPSTER.tokenmeta && (v.description || v.imageSha256)) {
      c.push({ pkg: TAPSTER.tokenmeta, func: 'SetMeta', args: [v.symbol, v.description, v.imageSha256] })
    }
    return c
  }, [launchpadPath, lpAddr, v])

  const imgBusy = img.s === 'busy'
  /** Image errors don't block: the token can launch without one (generated avatar). */
  const canSign = parsed.ok && !imgBusy && deployed && !signing

  const touch = (f: Field) => setTouched((o) => (o[f] ? o : { ...o, [f]: true }))
  const touchAll = (fs: Field[]) => setTouched((o) => ({ ...o, ...Object.fromEntries(fs.map((f) => [f, true])) }))
  /** Error shown under a field: after blur, or once the user pressed Next / Launch. */
  const err = (f: Field): Msg | undefined => ((touched[f] || submitTried) ? parsed.errors[f] : undefined)
  const missing = (fields: Field[] = FIELD_ORDER) => fields.filter((f) => parsed.errors[f]).map((f) => FIELD_LABEL[f][lang])

  // ---- image --------------------------------------------------------------------
  const imgAbort = useRef<AbortController | null>(null)
  const lastFile = useRef<File | null>(null)
  useEffect(() => () => imgAbort.current?.abort(), [])

  async function upload(p: Processed, ac: AbortController) {
    setImg({ s: 'busy', preview: p.previewUrl })
    try {
      const u = await uploadImage(p, ac.signal)
      if (!ac.signal.aborted) setImg({ s: 'done', preview: p.previewUrl, url: u.url, sha256: u.sha256, bytes: u.bytes, gif: p.gifFirstFrame })
    } catch (e) {
      if (!ac.signal.aborted) setImg({ s: 'error', preview: p.previewUrl, msg: e instanceof ImageError ? e.msg : OOPS, processed: p })
    }
  }
  async function pickImage(file: File | undefined | null, f: Fit = fit) {
    if (!file) return
    lastFile.current = file
    imgAbort.current?.abort()
    const ac = new AbortController()
    imgAbort.current = ac
    setImg({ s: 'busy' })
    let p: Processed
    try {
      p = await processImage(file, f)
    } catch (e) {
      if (!ac.signal.aborted) setImg({ s: 'error', msg: e instanceof ImageError ? e.msg : OOPS })
      return
    }
    if (ac.signal.aborted) return
    await upload(p, ac)
  }
  function changeFit(f: Fit) {
    setFit(f)
    if (lastFile.current && img.s !== 'none') pickImage(lastFile.current, f)
  }
  function retryImage() {
    if (img.s !== 'error' || !img.processed) return
    const ac = new AbortController()
    imgAbort.current = ac
    upload(img.processed, ac)
  }
  function removeImage() {
    imgAbort.current?.abort()
    lastFile.current = null
    setImg({ s: 'none' })
  }

  // ---- agent: fills text only, never the image -------------------------------------
  const [ask, setAsk] = useState('')
  const [thinking, setThinking] = useState(false)
  const [agentMsg, setAgentMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const reqId = useRef(0)
  function changeAsk(s: string) {
    setAsk(s)
    if (thinking || agentMsg) {
      reqId.current++ // a reply to the old text is dropped
      setThinking(false)
      setAgentMsg(null)
    }
  }
  async function fill(withDescription: boolean) {
    const id = ++reqId.current
    const asked = ask.trim()
    const stale = () => id !== reqId.current
    setAgentMsg(null)
    setThinking(true)
    const ml: Lang = /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/i.test(asked) ? 'vi' : lang
    const r = await runAgent(asked, ml)
    if (stale()) return
    const via = r.source === 'llm'
      ? (ml === 'vi' ? ' (AI đề xuất, luật Tapster kiểm tra cuối · testnet Onyx)' : ' (suggested by AI, checked by Tapster rules · Onyx testnet)')
      : (ml === 'vi' ? ' (bộ luật cố định · testnet Onyx)' : ' (fixed rules · Onyx testnet)')
    const supplyNote = /tổng cung|nguồn cung|supply|tỷ token|billion/i.test(asked) ? ' ' + t(ml, 'supplyFixed') : ''
    if (!r.ok) {
      setThinking(false)
      setAgentMsg({ ok: false, text: `“${asked}” → ${r.reason[ml]}${via}` })
      return
    }
    const s = r.spec
    let symNote = ''
    if (s.symbol && deployed) {
      const taken = await symbolTaken(s.symbol)
      if (stale()) return
      if (taken) {
        const alt = await freeSymbol(s.symbol)
        if (stale()) return
        symNote = ' ' + (ml === 'vi'
          ? `Ký hiệu ${s.symbol} đã có trên Onyx${alt ? `, đổi sang ${alt}` : ', hãy chọn ký hiệu khác'}.`
          : `${s.symbol} is already taken on Onyx${alt ? `; switched to ${alt}` : '; pick another symbol'}.`)
        if (alt) s.symbol = alt
      } else if (taken === false) {
        symNote = ' ' + (ml === 'vi' ? `Ký hiệu ${s.symbol} còn trống trên Onyx.` : `${s.symbol} is free on Onyx.`)
      }
    }
    const filled: Field[] = []
    if (s.name) { setName(s.name); filled.push('name') }
    if (s.symbol) { setSymbol(s.symbol); filled.push('symbol') }
    if (s.taxBps != null) setTaxPct(s.taxBps / 100)
    if (withDescription && s.description) { setDescription(s.description); filled.push('description') }
    if (s.x) setX(s.x)
    if (s.telegram) setTelegram(s.telegram)
    if (s.website) setWebsite(s.website)
    touchAll(filled) // B23: whatever the agent filled is checked by the same rules, errors show at once
    setThinking(false)
    setAgentMsg({ ok: true, text: `“${asked}” → ` + (ml === 'vi' ? 'Đã điền. Kiểm tra lại rồi ký.' : 'Filled in. Review, then sign.') + symNote + supplyNote + via })
  }

  // ---- sign ---------------------------------------------------------------------
  async function launch() {
    setSubmitTried(true)
    if (!parsed.ok || imgBusy || !deployed) return
    setTx(null)
    setSigning(true)
    try {
      const a = addr ? { address: addr } : await connectOnyx()
      setAddr(a.address)
      const hash = await signAndSend(a.address, calls)
      setTx({ ok: true, text: `${t(lang, 'sent')}: ${hash}`, hash })
    } catch (e) {
      const m = (e as Error).message ?? ''
      setTx({ ok: false, text: walletError(e, lang), retry: m.startsWith('WRONG_CHAIN') })
    } finally {
      setSigning(false)
    }
  }

  return {
    // fields
    name, setName, symbol, setSymbol, description, setDescription, x, setX, telegram, setTelegram, website, setWebsite,
    taxPct, setTaxPct, firstBuy, setFirstBuy,
    // image
    img, fit, changeFit, pickImage, retryImage, removeImage, imgBusy,
    // derived
    parsed, values: v, quote, calls, maxFirstBuy, deployed, canSign, signing,
    touch, touchAll, err, missing, submitTried, setSubmitTried,
    // agent
    ask, changeAsk, fill, thinking, agentMsg,
    // wallet
    addr, tx, launch,
  }
}

export type CreateForm = ReturnType<typeof useCreateForm>
