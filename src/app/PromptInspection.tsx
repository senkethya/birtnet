import { useState } from 'react'
import type { Summary } from '../modules/identification/pipeline'
import type { Row } from '../modules/identification/recognition'
import { CopyButton, type PromptLabHandle } from './PromptLab'
import { promptEvidence } from './promptEvidence'

export type Inspection = { rows: Row[], sendPrompts: PromptLabHandle['append'] }
const labels = {
  en: {
    copy: 'Copy Prompt', send: 'Send Both to Prompt Lab', rank: 'Rank', cosine: 'Cosine',
    max: 'Highest genus score', mean: 'Mean of G02 and G06', missing: 'Prompt unavailable',
    hint: 'Appends expected prompts first, then winning prompts.',
    busy: 'Prompt Lab is busy. Try again when it finishes.',
    full: 'Not enough room. Remove entries in Prompt Lab to stay within 64 prompts.',
    added: 'Added to Prompt Lab.',
  },
  km: {
    copy: 'ចម្លងឃ្លា', send: 'ផ្ញើទាំងពីរទៅមន្ទីរពិសោធន៍ឃ្លា', rank: 'ចំណាត់ថ្នាក់', cosine: 'កូស៊ីនុស',
    max: 'ពិន្ទុខ្ពស់បំផុតនៃពួក', mean: 'មធ្យមនៃ G02 និង G06', missing: 'មិនមានឃ្លា',
    hint: 'បន្ថែមឃ្លាចម្លើយត្រឹមត្រូវមុន រួចបន្ថែមឃ្លាលេខ១។',
    busy: 'មន្ទីរពិសោធន៍ឃ្លាកំពុងដំណើរការ។ សូមព្យាយាមម្ដងទៀត។',
    full: 'សូមលុបឃ្លាខ្លះក្នុងមន្ទីរពិសោធន៍ ដើម្បីកុំឱ្យលើស ៦៤ ឃ្លា។',
    added: 'បានបន្ថែមទៅមន្ទីរពិសោធន៍ឃ្លា។',
  },
}

export function PromptInspection({ summary, inspection, language }: {
  summary: Summary, inspection: Inspection, language: keyof typeof labels
}) {
  const [status, setStatus] = useState<ReturnType<Inspection['sendPrompts']>>()
  const t = labels[language]
  const { top, correct } = summary
  if (!top) return null
  const winner = promptEvidence(inspection.rows, summary, top.name)
  const expected = correct && promptEvidence(inspection.rows, summary, correct.name)

  function panel(hit: typeof winner, rank: number | null) {
    return <section className="prompt-evidence">
      {hit ? <>
        <small>{t.rank} {rank ?? '—'} · {t.cosine} · {hit.profile}</small>
        {hit.genus && <p>{t.max} · <i>{hit.genus}</i></p>}
        {hit.prompts.length > 1 && <p>{t.mean}</p>}
        {hit.prompts.map(prompt => <article key={prompt.label}>
          {hit.prompts.length > 1 && <small>{prompt.label} · {prompt.score.toFixed(6)}</small>}
          <code>{prompt.text}</code>
          <CopyButton label={t.copy} content={() => prompt.text} language={language} />
        </article>)}
      </> : t.missing}
    </section>
  }

  return <>
    {panel(winner, 1)}
    {correct && panel(expected ?? undefined, correct.rank)}
    {expected && winner && <section className="prompt-transfer crop-actions">
      <button type="button" className="button" onClick={() =>
        setStatus(inspection.sendPrompts([...expected.prompts, ...winner.prompts].map(p => p.text)))}>
        {t.send}
      </button>
      <small>{t.hint}</small>
      <span role="status">{status && t[status]}</span>
    </section>}
  </>
}
