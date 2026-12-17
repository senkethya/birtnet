import { useMemo, useState } from 'react'
import { groups, loadMorphology, morphologyData, traitRank, variants, type Morphology, type Variant } from '../infrastructure/morphology'
import type { ResearchData } from '../infrastructure/research'
import { similarity } from '../modules/identification/attributes'
import { BirdNames } from '../shared/BirdNames'

const copy = {
  en: {
    load: 'Load V06.1 bundle', error: 'Check v06.json and the active expanded V02 package.',
    variant: 'V06 representation', title: 'Morphological characteristics', missing: 'Unavailable',
    ranking: 'Characteristic-only rank', regional: 'Regional prompts', individual: 'Individual prompts',
    general: 'General', male: 'Male', female: 'Female', juvenile: 'Juvenile',
    head: 'Head and bill', upper: 'Upperparts and wings', under: 'Underparts', tail: 'Tail and legs',
    overall: 'Shape and proportions', diagnostic: 'Inspection only', combined: 'Combined score',
  },
  km: {
    load: 'ផ្ទុកកញ្ចប់ V06.1', error: 'ពិនិត្យ v06.json និងកំណែ V02 ដែលកំពុងប្រើ។',
    variant: 'ទម្រង់ V06', title: 'លក្ខណៈរូបសាស្ត្រ', missing: 'មិនមាន',
    ranking: 'ចំណាត់ថ្នាក់តាមលក្ខណៈ', regional: 'ឃ្លាតាមផ្នែករាងកាយ', individual: 'ឃ្លានីមួយៗ',
    general: 'ទូទៅ', male: 'ឈ្មោល', female: 'ញី', juvenile: 'មិនទាន់ពេញវ័យ',
    head: 'ក្បាលនិងចំពុះ', upper: 'ផ្នែកខាងលើនិងស្លាប', under: 'ផ្នែកខាងក្រោម', tail: 'កន្ទុយនិងជើង',
    overall: 'រូបរាងនិងសមាមាត្រ', diagnostic: 'សម្រាប់ពិនិត្យប៉ុណ្ណោះ', combined: 'ពិន្ទុសរុប',
  },
}

export function useMorphology(base?: ResearchData) {
  const [loaded, setLoaded] = useState<Morphology>()
  const [variant, setVariant] = useState<Variant>('A')
  const pack = loaded && loaded.asset === base?.characteristics.asset ? loaded : undefined
  const view = useMemo(() => base && pack && morphologyData(pack, base, variant), [base, pack, variant])
  return { view, pack, variant, setVariant, setLoaded }
}

type Props = {
  state: ReturnType<typeof useMorphology>, base: ResearchData, language: 'en' | 'km',
  active: boolean, id: string, image?: Float32Array
}

export function MorphologyPanel({ state, base, language, active, id, image }: Props) {
  const [error, setError] = useState(false)
  const t = copy[language]
  const { pack, view, variant } = state
  async function load(file: File) {
    try {
      state.setLoaded(await loadMorphology(file, base))
      setError(false)
    } catch { setError(true) }
  }
  if (!pack || !view) return <>
    <label>{t.load}<input className="input" type="file" accept=".json" onChange={event => {
      const file = event.target.files?.[0]
      if (file) void load(file)
      event.target.value = ''
    }} /></label>
    {error && <p role="alert">{t.error}</p>}
  </>
  if (!active) return null
  const row = pack.rows[id]
  const before = image && traitRank(base, image, id)
  const after = image && traitRank(view, image, id)
  function value(prompt: string) {
    return image && pack ? similarity(image, pack.vectors[prompt]).toFixed(6) : '—'
  }
  return <div className="investigation v05">
    <label>{t.variant}
      <select className="input" value={variant} onChange={e => state.setVariant(e.target.value as Variant)}>
        {variants.map(k => <option key={k}>{k}</option>)}
      </select>
    </label>
    <h3>{t.title}</h3>
    <BirdNames bird={base.byId.get(id)!} />
    {!row ? <p>{t.missing}</p> : <>
      <p>{t.ranking} · V02 #{before?.rank ?? '—'} → V06 #{after?.rank ?? '—'}</p>
      <p>{t.combined} · V02 {before?.score.toFixed(6) ?? '—'} → V06 {after?.score.toFixed(6) ?? '—'}</p>
      {view.profiles.get(id)?.descriptions.general.map(p => <p key={p} lang="en">{p} · {value(p)}</p>)}
      <details><summary>{t.regional}</summary>
        {groups.map(group => {
          const prompt = row.prompts.D[row.regions.indexOf(group)]
          return <p key={group}>{t[group]} · {prompt
            ? <span lang="en">{prompt} · {value(prompt)}</span> : t.missing}</p>
        })}
      </details>
      <details><summary>{t.individual}</summary>
        {row.atoms.map((a, i) => <p key={i}>{t[a.appearance]} · {t[a.region]} · <span lang="en">{a.prompt}</span>
          {' · '}{value(a.prompt)}{!a.scored && ' · ' + t.diagnostic}</p>)}
      </details>
    </>}
  </div>
}
