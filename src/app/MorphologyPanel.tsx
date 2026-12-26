import { usePreference } from './usePreference'
import { useMemo, useState } from 'react'
import { BundleError, compatibleControl, type BundleIssue, control, templates, type Probe, groups, loadMorphology, morphologyData, traitRank, variants, type Morphology, type Variant } from '../infrastructure/morphology'
import type { ResearchData } from '../infrastructure/research'
import { similarity } from '../modules/identification/attributes'
import { BirdNames } from '../shared/BirdNames'

const copy = {
  en: {
    load: 'Load V06 bundle (V06.3 or V06.1)',
    help: 'Choose the generated v06.json here. Expanded V02 is optional and only needed for side-by-side V02 scores.',
    json: 'Cannot parse JSON. Choose the complete generated v06.json.',
    sourceFile: 'This is a source draft. Choose the encoded v06.json from the private run folder.',
    editor: 'Use the characteristic editor for V02 packages and backups.',
    version: 'Expected a V06.3 or V06.1 bundle under 8 MB.',
    checksum: 'Checksum mismatch. Use the unchanged V06.3 run-1 or V06.1 run-3 v06.json.',
    model: 'The model revision differs from the active BioCLIP revision.',
    catalogue: 'The bundle species do not match the eligible catalogue or reference images.',
    read: 'Cannot read this file. Check access and retry.', loading: 'Checking bundle…',
    unmatched: 'Expanded V02 comparison unavailable. The matching package is V02-cfe4afc3c6f84a3c.',
    locked: 'Finish editing before switching datasets.',
    mode: 'V06 evidence', anatomy: 'Anatomy only', type: 'Bird type only', text: 'B + bird type in one prompt',
    mean: 'B and bird type · mean cosine', level: 'Group vocabulary', specific: 'Narrower where available',
    template: 'Bird type template', draft: 'Experimental group labels. Shared prompts give identical scores.',
    fallback: 'No narrower label. Using the general group.', groupRank: 'Group rank', comparison: 'Bird type scores', tokens: 'tokens',
    variant: 'V06 representation', title: 'Morphological characteristics', missing: 'Unavailable',
    ranking: 'Characteristic-only rank', regional: 'Regional prompts', individual: 'Individual prompts',
    general: 'General', male: 'Male', female: 'Female', juvenile: 'Juvenile',
    head: 'Head and bill', upper: 'Upperparts and wings', under: 'Underparts', tail: 'Tail and legs',
    overall: 'Shape and proportions', diagnostic: 'Inspection only', combined: 'Combined score',
  },
  km: {
    load: 'ផ្ទុកកញ្ចប់ V06 (V06.3 ឬ V06.1)',
    help: 'ជ្រើស v06.json ដែលបានបង្កើតនៅទីនេះ។ ត្រូវការ Expanded V02 តែសម្រាប់ប្រៀបធៀបពិន្ទុប៉ុណ្ណោះ។',
    json: 'មិនអាចអាន JSON។ ជ្រើស v06.json ពេញលេញ។',
    sourceFile: 'នេះជាសេចក្ដីព្រាង។ ជ្រើស v06.json ដែលបានបំប្លែងរួច។',
    editor: 'សូមប្រើកម្មវិធីកែលក្ខណៈសម្រាប់កញ្ចប់ V02 និងឯកសារបម្រុង។',
    version: 'ត្រូវការកញ្ចប់ V06.3 ឬ V06.1 ក្រោម 8 MB។',
    checksum: 'លេខផ្ទៀងផ្ទាត់មិនត្រូវគ្នា។ ប្រើ v06.json ពី V06.3 run-1 ឬ V06.1 run-3។',
    model: 'កំណែ BioCLIP មិនត្រូវគ្នា។', catalogue: 'ប្រភេទបក្សីមិនត្រូវនឹងបញ្ជី ឬរូបយោង។',
    read: 'មិនអាចអានឯកសារ។ សូមសាកម្ដងទៀត។', loading: 'កំពុងពិនិត្យកញ្ចប់…',
    unmatched: 'មិនអាចប្រៀបធៀប Expanded V02។ ត្រូវការកញ្ចប់ V02-cfe4afc3c6f84a3c។',
    locked: 'សូមបញ្ចប់ការកែមុនប្ដរសំណុំទិន្នន័យ។',
    mode: 'ភស្តុតាង V06', anatomy: 'តែកាយវិភាគ', type: 'តែក្រុមបក្សី', text: 'B និងក្រុមបក្សីក្នុងឃ្លាតែមួយ',
    mean: 'B និងក្រុមបក្សី · មធ្យមកូស៊ីនុស', level: 'ពាក្យក្រុម', specific: 'ក្រុមតូចបើមាន',
    template: 'ទម្រង់ឃ្លាក្រុមបក្សី', draft: 'ឈ្មោះក្រុមសាកល្បង។ ឃ្លាដូចគ្នាមានពិន្ទុដូចគ្នា។',
    fallback: 'គ្មានក្រុមតូច។ ប្រើក្រុមទូទៅ។', groupRank: 'ចំណាត់ថ្នាក់ក្រុម', comparison: 'ពិន្ទុក្រុមបក្សី', tokens: 'ថូខិន',
    variant: 'ទម្រង់ V06', title: 'លក្ខណៈរូបសាស្ត្រ', missing: 'មិនមាន',
    ranking: 'ចំណាត់ថ្នាក់តាមលក្ខណៈ', regional: 'ឃ្លាតាមផ្នែករាងកាយ', individual: 'ឃ្លានីមួយៗ',
    general: 'ទូទៅ', male: 'ឈ្មោល', female: 'ញី', juvenile: 'មិនទាន់ពេញវ័យ',
    head: 'ក្បាលនិងចំពុះ', upper: 'ផ្នែកខាងលើនិងស្លាប', under: 'ផ្នែកខាងក្រោម', tail: 'កន្ទុយនិងជើង',
    overall: 'រូបរាងនិងសមាមាត្រ', diagnostic: 'សម្រាប់ពិនិត្យប៉ុណ្ណោះ', combined: 'ពិន្ទុសរុប',
  },
}

export function useMorphology(base?: ResearchData, initial: Variant = 'A') {
  const [pack, setLoaded] = useState<Morphology>()
  const [variant, setVariant] = usePreference<Variant>('variant.' + initial, initial, variants)
  const [mode, setMode] = usePreference<Probe['mode']>('probe.mode', control.mode, ['anatomy', 'type', 'text', 'mean'])
  const [level, setLevel] = usePreference<Probe['level']>('probe.level', control.level, ['general', 'specific'])
  const [template, setTemplate] = usePreference<Probe['template']>('probe.template', control.template, templates)
  const probe = useMemo(() => initial === 'A' ? control : { mode, level, template }, [initial, mode, level, template])
  const view = useMemo(() => base && pack && morphologyData(pack, base, variant, probe), [base, pack, variant, probe])
  return { view, pack, probe, setMode, setLevel, setTemplate, variant, setVariant, setLoaded }
}

export function BundleLoader({ base, language, locked, loading, busy, activate }: {
  base: ResearchData, language: 'en' | 'km', locked: boolean, loading: boolean,
  busy: (value: boolean) => void, activate: (pack: Morphology, file: File) => Promise<void>
}) {
  const t = copy[language]
  const [error, setError] = useState<BundleIssue>()
  async function load(file: File) {
    busy(true)
    setError(undefined)
    try { await activate(await loadMorphology(file, base), file) }
    catch (e) { setError(e instanceof BundleError ? e.issue : 'read') }
    finally { busy(false) }
  }
  return <div className="investigation v05">
    <label><strong>{t.load}</strong><input className="input" type="file" accept=".json"
      disabled={locked || loading} onChange={event => {
        const file = event.target.files?.[0]
        if (file) void load(file)
        event.target.value = ''
      }} /></label>
    <small>{t.help}</small>
    <code>tools/ai/outputs/v06-3/private/run-1/v06.json</code>
    {locked && <small>{t.locked}</small>}
    {loading && <p role="status">{t.loading}</p>}
    {error && <p role="alert">{t[error === 'draft' ? 'sourceFile' : error]}</p>}
  </div>
}

type Props = {
  state: ReturnType<typeof useMorphology>, expanded?: ResearchData, language: 'en' | 'km',
  id: string, image?: Float32Array
}

export function MorphologyPanel({ state, expanded, language, id, image }: Props) {
  const t = copy[language]
  const { pack, view, variant, probe } = state
  if (!pack || !view) return null
  const base = compatibleControl(pack, expanded)
  const row = pack.rows[id]
  const vocab = pack.birdTypes?.[id]
  const terms = pack.experiments?.[['type', probe.level, probe.template].join('/')]
  const distinct = [...new Set(Object.values(terms ?? {}).flat())]
  if (image) distinct.sort((a,b) => similarity(image, pack.vectors[b]) - similarity(image, pack.vectors[a]))
  const before = image && base && traitRank(base, image, id)
  const after = image && traitRank(view, image, id)
  function value(prompt: string) {
    return image && pack ? similarity(image, pack.vectors[prompt]).toFixed(6) : '—'
  }
  return <div className="investigation v05">
    {pack.experiments && <>
      <label>{t.mode}<select className="input" value={probe.mode} onChange={e =>
        state.setMode(e.target.value as Probe['mode'])}>
        {(['anatomy', 'type', 'text', 'mean'] as const).map(k => <option key={k} value={k}>{t[k]}</option>)}
      </select></label>
      {probe.mode !== 'anatomy' && <>
        <p>{t.draft}</p>
        <label>{t.level}<select className="input" value={probe.level} onChange={e =>
          state.setLevel(e.target.value as Probe['level'])}>
          <option value="general">{t.general}</option><option value="specific">{t.specific}</option>
        </select></label>
        <label>{t.template}<select className="input" value={probe.template} onChange={e =>
          state.setTemplate(e.target.value as Probe['template'])}>
          {templates.map(k => <option key={k} value={k}>{k} · {(probe.level === 'specific' && vocab?.specific[k]) || vocab?.general[k]}</option>)}
        </select></label>
        {probe.level === 'specific' && vocab && !vocab.specific[probe.template] && <p>{t.fallback}</p>}
        <details><summary>{t.comparison}</summary>
          {distinct.map(p => <p key={p} lang="en">{p} · {value(p)}</p>)}
        </details>
      </>}
    </>}
    {probe.mode === 'anatomy' && <label>{t.variant}
      <select className="input" value={variant} onChange={e => state.setVariant(e.target.value as Variant)}>
        {variants.map(k => <option key={k}>{k}</option>)}
      </select>
    </label>}
    <h3>{t.title}</h3>
    {!base && <small>{t.unmatched}</small>}
    <BirdNames bird={view.byId.get(id)!} />
    {!row ? <p>{t.missing}</p> : <>
      {probe.mode === 'type' && terms
        ? <p>{t.groupRank} · {terms[id][0]} · #{image ? distinct.indexOf(terms[id][0]) + 1 : '—'}/{distinct.length}</p>
        : <p>{t.ranking} · {base && <>V02 #{before?.rank ?? '—'} → </>}V06 #{after?.rank ?? '—'}</p>}
      <p>{t.combined} · {base && <>V02 {before?.score.toFixed(6) ?? '—'} → </>}V06 {after?.score.toFixed(6) ?? '—'}</p>
      {view.profiles.get(id)?.descriptions.general.map(p => <p key={p} lang="en">{p} · {value(p)} · {pack.tokens[p]} {t.tokens}</p>)}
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
