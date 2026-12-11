// Newbie: the same 3 light steps as before. Only changes (D28): image file instead of a
// URL field, byte-exact checks with the error under each field, first-buy cap, timeouts.
// No description / X / Telegram / Website fields here.
import { useState } from 'react'
import { t, type Lang } from '../../i18n'
import type { Field } from '../../lib/tokenmeta'
import { UI_NAME_MAX, byteLen } from '../../lib/tokenmeta'
import type { CreateForm } from '../../lib/useCreateForm'
import { AiFillBar, FirstBuyField, ImagePicker, LaunchBlock, SafetyBox, TaxField, TextField, TxReview } from './parts'

const STEP_FIELDS: Field[][] = [['image', 'name', 'symbol'], ['tax', 'firstBuy'], []]

export function NewbieCreate({ f, lang }: { f: CreateForm; lang: Lang }) {
  const [step, setStep] = useState(0)
  const steps = [t(lang, 'step1'), t(lang, 'step2'), t(lang, 'step3')]
  const stepMissing = f.missing(STEP_FIELDS[step])

  // Next is never silently disabled: pressing it shows what is missing (B17).
  function next() {
    f.touchAll(STEP_FIELDS[step])
    if (stepMissing.length === 0 && !(step === 0 && f.imgBusy)) setStep(step + 1)
  }

  return (
    <>
      <AiFillBar f={f} lang={lang} withDescription={false} />

      <ol className="stepper" aria-label="steps">
        {steps.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={i < step ? 'done' : ''}>{s}</li>
        ))}
      </ol>

      <div className="create-grid">
        <div className="form">
          {step === 0 && (
            <fieldset>
              <legend className="sr-only">{steps[0]}</legend>
              <TextField lang={lang} label={t(lang, 'name')} value={f.name} onChange={f.setName} onBlur={() => f.touch('name')}
                error={f.err('name')} count={{ n: byteLen(f.name.trim()), max: UI_NAME_MAX, unit: 'byte' }} />
              <TextField lang={lang} label={t(lang, 'symbol')} value={f.symbol} onChange={f.setSymbol} onBlur={() => f.touch('symbol')}
                error={f.err('symbol')} upper count={{ n: f.symbol.replace(/\s+/g, '').length, max: 10 }} />
              <p className="hint">{t(lang, 'supplyFixed')}</p>
              <ImagePicker f={f} lang={lang} />
            </fieldset>
          )}
          {step === 1 && (
            <fieldset>
              <legend className="sr-only">{steps[1]}</legend>
              <TaxField f={f} lang={lang} />
              <FirstBuyField f={f} lang={lang} />
            </fieldset>
          )}
          {step === 2 && <LaunchBlock f={f} lang={lang} label={t(lang, 'launchBtn')} />}
          <div className="nav-steps">
            {step > 0 && <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>{t(lang, 'back')}</button>}
            {step < 2 && <button type="button" className="btn" onClick={next}>{t(lang, 'next')}</button>}
          </div>
          {step < 2 && stepMissing.length > 0 && STEP_FIELDS[step].some((x) => f.err(x)) && (
            <p className="field-err" role="alert">{lang === 'vi' ? 'Còn thiếu / sai' : 'Missing / wrong'}: {stepMissing.join(', ')}</p>
          )}
        </div>
        <SafetyBox lang={lang} />
      </div>

      {step === 2 && <TxReview calls={f.calls} lang={lang} pro={false} />}
    </>
  )
}
