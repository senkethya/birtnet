import { useEffect, useMemo, useRef, useState } from 'react'
import { loadResearch, type ResearchData } from '../infrastructure/research'
import { restoreMorphology, restoreExpanded, storePackage } from '../infrastructure/researchPackages'
import { morphologyData, type Probe } from '../infrastructure/morphology'
import { eligible } from '../infrastructure/traitDrafts'
import { loadV08 } from '../infrastructure/v08'
import { prepareAdaptive } from '../infrastructure/adaptive'
import { loadR11 } from '../infrastructure/r11'
import { loadV07 } from '../infrastructure/v07'
import { measure, rerank } from '../modules/identification/research'
import { speciesRows } from '../modules/identification/recognition'
import type { Bird } from '../modules/bird/catalogue'
import { CharacteristicComparison, ExpectedSpecies } from './CharacteristicComparison'
import { researchContext, type ResearchInput } from './researchContext'
import { Rankings } from './Rankings'
import { PromptLab, type PromptLabHandle } from './PromptLab'
import { NativePromptResearch } from './NativePromptResearch'
import { TraitEditor } from './TraitEditor'
import './research.css'
import './workspace.css'

const probe: Probe = { mode: 'text', level: 'general', template: 'bareGroup' }
async function packages() {
  const base = await loadResearch()
  const [latest, pack, probes, edited] = await Promise.all([
    loadV08(base).catch(() => undefined), restoreMorphology(base,'v06').catch(() => undefined),
    loadV07().catch(() => undefined), restoreExpanded(base).catch(() => undefined),
  ])
  const adaptive = latest && probes ? await prepareAdaptive(latest.adaptive, probes).catch(() => undefined) : undefined
  const priority = probes && await loadR11(probes).catch(() => undefined)
  const previous = pack && morphologyData(pack, base, 'B', probe)
  if (previous && pack) {
    for (const profile of previous.profiles.values()) {
      const [text] = profile.descriptions.general
      profile.encodedPrompt = { text, tokens: pack.tokens[text] }
    }
  }
  return { base, latest, pack, probes, edited, previous, adaptive, priority }
}
type Assets = Awaited<ReturnType<typeof packages>>

export default function ResearchWorkspace(input: ResearchInput) {
  const [assets, setAssets] = useState<Assets>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    packages().then(data => { if (live) setAssets(data) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [])
  if (failed) return <p role="alert">{input.language === 'en' ? 'Research catalogue unavailable' : 'គ្មានបញ្ជីស្រាវជ្រាវ'}</p>
  return assets ? <Workspace {...input} assets={assets} /> : <p role="status">…</p>
}

function Workspace({ assets, ...input }: ResearchInput & { assets: Assets }) {
  const { base, latest, previous, probes, pack } = assets
  const { file, language, result } = input
  const en = language === 'en'
  const [target, setTarget] = useState<{ file?: File, bird?: Bird }>({})
  const [selected, setSelected] = useState(base.birds[0].id)
  const [edited, setEdited] = useState(assets.edited)
  const [dirty, setDirty] = useState(false)
  const [dataset, setDataset] = useState('C-V08')
  const [storageError, setStorageError] = useState(false)
  const lab = useRef<PromptLabHandle>(null)
  const editor = useRef<HTMLDetailsElement>(null)
  const expected = target.file === file ? target.bird : undefined
  const context = researchContext(input, expected)
  const { image, metadata } = context
  const data = dataset === 'C-V08' ? latest?.combined : dataset === 'C-V06.3' ? previous : edited
  const datasets = useMemo(() => {
    const profiles: Record<string, ResearchData['profiles']> = {}
    if (latest) profiles['C-V08'] = latest.combined.profiles
    if (previous) profiles['C-V06.3'] = previous.profiles
    return profiles
  }, [latest,previous])
  const rows = useMemo(() => image && result ? speciesRows(image, result.matches, eligible, base.byId, datasets) : [],
    [image,result,base,datasets])
  const inspection = useMemo(() => {
    if (!data || !result || !image) return
    const scores = measure(result.matches, image, data.profiles)
    return { data, image, scores, rows: rerank(scores,'taxonomy',scores.length,0),
      pack: data === previous ? pack : undefined, probe, method: dataset, retrieval: scores.length,
      diagnosticReferences: true, references: 'five · maximum' }
  }, [data, result, image, previous, pack, dataset])
  const coverage = useMemo(() => Object.fromEntries(Object.entries(datasets).map(([key,profiles]) =>
    [key, [...profiles.values()].filter(p => eligible.has(p.id) && p.characteristic).length])), [datasets])
  function inspect(id: string) {
    if (!dirty) setSelected(id)
    if (editor.current) {
      editor.current.open = true
      editor.current.scrollIntoView()
    }
  }
  const profile = data?.profiles.get(selected)
  return <>
    <Rankings sendPrompts={texts => lab.current?.append(texts) ?? 'busy'} context={context} probes={probes} latest={latest} adaptive={assets.adaptive} priority={assets.priority} rows={rows} coverage={coverage}
      settings={{ 'C-V08': latest?.combined.characteristics, 'C-V06.3': previous?.characteristics }} inspect={inspect} birds={base.byId}>
      {summary => <section className="research-context panel">
        <h2>{en ? 'Research context' : 'បរិបទស្រាវជ្រាវ'}</h2>
        <ExpectedSpecies language={language} birds={base.birds} bird={expected} choose={bird => setTarget({ file, bird })} />
        {summary}
        {expected && <p>{expected.family} · <i>{metadata.expectedSpecies?.genus}</i></p>}
        <p>{metadata.photo?.name} {input.crop && ' · ' + JSON.stringify(input.crop)}</p>
        <p>BioCLIP 2 · INT8 · {image ? (en ? 'Embedding cached' : 'បានរក្សាទុកវ៉ិចទ័រ') : '—'}</p>
        <small>{metadata.revision}</small>
        {latest ? <p><strong>C-V08</strong> · {latest.combined.characteristics.version.split(' · ')[0]} · {latest.combined.profiles.size}
          {' '}{en ? 'loaded' : 'បានផ្ទុក'} · {coverage['C-V08']}/{eligible.size} {en ? 'eligible' : 'មានសិទ្ធិ'}</p> :
          <p role="alert">{en ? 'C-V08 failed to load. Check the encoded v08.json package and reload.' : 'មិនអាចផ្ទុក C-V08។ ពិនិត្យ v08.json។'}</p>}
        {!previous && <p role="alert">C-V06.3 · {en ? 'Unavailable' : 'មិនមាន'}</p>}
        {probes && !assets.priority && <p role="alert">R11 · {en ? 'Priority package unavailable or invalid' : 'កញ្ចប់មិនមាន ឬមិនត្រឹមត្រូវ'}</p>}
        {latest && probes && !assets.adaptive && <p role="alert">Adaptive · {en ? 'Invalid profile or encoding' : 'ទម្រង់មិនត្រឹមត្រូវ'}</p>}
        {!probes?.G06 && <p role="alert">{en ? 'Taxonomic package incomplete' : 'កញ្ចប់ចំណាត់ថ្នាក់មិនពេញលេញ'}</p>}
      </section>}
    </Rankings>
    <NativePromptResearch context={context} send={texts => lab.current?.append(texts) ?? 'busy'} />
    <details ref={editor} className="research-block">
      <summary>{en ? 'Characteristic inspection and editing' : 'ពិនិត្យ និងកែសម្រួលលក្ខណៈ'}</summary>
      <label>{en ? 'Inspection dataset' : 'សំណុំទិន្នន័យ'}<select className="input" value={dataset} disabled={dirty}
        onChange={e => setDataset(e.target.value)}>
        <option disabled={!latest}>C-V08</option><option disabled={!previous}>C-V06.3</option>
        {edited && <option value="edited">{en ? 'Local editor package' : 'កញ្ចប់កែសម្រួល'}</option>}
      </select></label>
      {inspection && <CharacteristicComparison context={inspection} language={language} inspected={base.byId.get(selected)}
        metadata={metadata} winner={inspection.rows[0].id} />}
      {profile && <details><summary>{base.byId.get(selected)?.englishName} · {en ? 'Source and prompt' : 'ប្រភព និងឃ្លា'}</summary>
        <pre>{JSON.stringify({ descriptions: profile.descriptions, prompt: profile.encodedPrompt }, null, 2)}</pre>
      </details>}
      {storageError && <p role="alert">{en ? 'Local package could not be saved' : 'មិនអាចរក្សាទុកកញ្ចប់'}</p>}
      <TraitEditor original={base} data={data ?? { ...base, profiles: new Map() }} language={language}
        id={selected} select={setSelected} editing={setDirty} rows={inspection?.rows ?? []}
        apply={async (next, encoded) => {
          setStorageError(false)
          await storePackage('expanded', encoded).catch(() => setStorageError(true))
          setEdited(next)
          setDataset('edited')
        }} />
    </details>
    <PromptLab ref={lab} language={language} birds={base.byId} expected={expected} file={file} crop={input.crop}
      image={image} metadata={metadata} />
  </>
}
