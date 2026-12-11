import { t, type Lang } from '../i18n'
import { useCreateForm } from '../lib/useCreateForm'
import { NewbieCreate } from './create/NewbieCreate'
import { ProCreate } from './create/ProCreate'

/** One form state for both modes, so switching Newbie ↔ Pro keeps what was typed. */
export function Create({ lang, pro }: { lang: Lang; pro: boolean }) {
  const f = useCreateForm(lang)
  return (
    <section className="create" data-mode={pro ? 'pro' : 'newbie'} aria-labelledby="create-h">
      <h2 id="create-h">{t(lang, 'navCreate')}</h2>
      <p className="badge-demo" role="note">{t(lang, 'demoBadge')}</p>
      {pro ? <ProCreate f={f} lang={lang} /> : <NewbieCreate f={f} lang={lang} />}
    </section>
  )
}
