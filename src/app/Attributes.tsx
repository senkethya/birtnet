import { useMemo, useState } from 'react'
import { checksum, defaults, regions, scoreAttributes, type Probes, type Settings } from '../modules/identification/attributes'
import { loadProbes } from '../infrastructure/probes'
import type { ResearchData } from '../infrastructure/research'
import { BirdNames } from '../shared/BirdNames'

const copy = {
  en: {
    title: 'V05 · Attribute comparison', load: 'Load v05.json', failed: 'Check the file and active expanded V02 version.',
    help: 'Whole-image similarities only. A lower score cannot confirm a contradiction or visibility.',
    mode: 'Representation', colour: 'Colour dominant (3× colour phrases)', equal: 'Equal weights',
    c: 'Colour', p: 'Markings', s: 'Shape', b: 'Bill', h: 'Head and face', u: 'Throat, breast and belly',
    w: 'Back and wings', t: 'Tail and legs', combined: 'Combined', missing: 'Unavailable', rank: 'Rank',
    general: 'General', male: 'Male', female: 'Female', juvenile: 'Juvenile', pairs: 'Competing attributes',
    list: 'Characteristic ranking', close: 'Unload V05', pending: 'Identify a photo to compare scores.',
    A: 'Visual features', B: 'Body regions', C: 'Weighted regions', absent: 'No active evidence',
  },
  km: {
    title: 'V05 · ប្រៀបធៀបលក្ខណៈ', load: 'ផ្ទុក v05.json', failed: 'ពិនិត្យឯកសារ និងកំណែ V02 ដែលកំពុងប្រើ។',
    help: 'ភាពស្រដៀងនៃរូបទាំងមូល។ ពិន្ទុទាបមិនបញ្ជាក់ថាលក្ខណៈផ្ទុយ ឬមើលឃើញឡើយ។',
    mode: 'ទម្រង់', colour: 'ផ្តោតលើពណ៌ (៣ ដង)', equal: 'ទម្ងន់ស្មើគ្នា',
    c: 'ពណ៌', p: 'លំនាំ', s: 'រូបរាង', b: 'ចំពុះ', h: 'ក្បាលនិងមុខ', u: 'បំពង់ក ទ្រូង និងពោះ',
    w: 'ខ្នងនិងស្លាប', t: 'កន្ទុយនិងជើង', combined: 'សរុប', missing: 'មិនមាន', rank: 'ចំណាត់ថ្នាក់',
    general: 'ទូទៅ', male: 'ឈ្មោល', female: 'ញី', juvenile: 'មិនទាន់ពេញវ័យ', pairs: 'លក្ខណៈប្រៀបធៀប',
    list: 'ចំណាត់ថ្នាក់តាមលក្ខណៈ', close: 'បិទ V05', pending: 'សម្គាល់រូបថតដើម្បីប្រៀបធៀបពិន្ទុ។',
    A: 'លក្ខណៈមើលឃើញ', B: 'ផ្នែករាងកាយ', C: 'ទម្ងន់ផ្នែករាងកាយ', absent: 'គ្មានទិន្នន័យសកម្ម',
  },
}

export function useAttributes(data?: ResearchData, image?: Float32Array) {
  const [loaded, setLoaded] = useState<Probes>()
  const [settings, set] = useState<Settings>(defaults)
  const pack = loaded && loaded.asset === data?.characteristics.asset ? loaded : undefined
  const result = useMemo(() => pack && image && {
    ...scoreAttributes(pack, image, settings), checksum, mapping: pack.mapping, version: pack.version,
  }, [pack, image, settings])
  return { pack, result, settings, set, setLoaded }
}

type Props = {
  model: ReturnType<typeof useAttributes>, data: ResearchData, language: 'en' | 'km',
  selected: string, select: (id: string) => void
}

export function Attributes({ model, data, language, selected, select }: Props) {
  const { settings, set, pack, result, setLoaded } = model
  const [failed, setFailed] = useState(false)
  const t = copy[language]
  const row = result?.ranking.find(r => r.id === selected)
  const format = (n?: number | null) => n == null ? t.missing : n.toFixed(5)
  async function load(file: File) {
    try {
      setLoaded(await loadProbes(file, data))
      setFailed(false)
    } catch { setFailed(true) }
  }
  if (!data.characteristics.version.startsWith('V02-')) return null
  return <details className="investigation v05">
    <summary>{t.title}</summary>
    <p>{t.help}</p>
    {!pack ? <>
      <label>{t.load}<input className="input" type="file" accept=".json" onChange={event => {
        const file = event.target.files?.[0]
        if (file) void load(file)
        event.target.value = ''
      }} /></label>
      {failed && <p role="alert">{t.failed}</p>}
    </> : <>
      <label>{t.mode}<select className="input" value={settings.mode}
        onChange={e => set({ ...settings, mode: e.target.value as Settings['mode'] })}>
        {(['A','B','C'] as const).map(k => <option key={k} value={'V05-' + k}>V05-{k} · {t[k]}</option>)}
      </select></label>
      {settings.mode === 'V05-C' && <>
        <button className="button" onClick={() => set({ ...defaults, mode: 'V05-C' })}>{t.equal}</button>
        <label>{t.colour}<input type="checkbox" checked={settings.colour}
          onChange={e => set({ ...settings, colour: e.target.checked })} /></label>
        {regions.map(key => <label key={key}>{t[key]} · {settings.weights[key]}
          <input type="range" min="0" max="10" value={settings.weights[key]}
            onChange={e => set({ ...settings, weights: { ...settings.weights, [key]: Number(e.target.value) } })} />
        </label>)}
      </>}
      {!result ? <p>{t.pending}</p> : <>
        <BirdNames bird={data.byId.get(selected)!} />
        <p>{t.rank} {row?.rank ?? t.absent} · {t.combined} {format(row?.combined)}</p>
        {row?.appearances.map(a => <div key={a.appearance}>
          <strong>{t[a.appearance]} · {format(a.combined)}</strong>
          {a.groups.map(g => <p key={g.key}>{t[g.key]} · {format(g.score)}</p>)}
          <p lang="en">{pack.rows[selected].filter(item => item.appearance === a.appearance ||
            (a.appearance !== 'juvenile' && item.appearance === 'general')).map(item => item.text).join(' · ')}</p>
        </div>)}
        <details><summary>{t.pairs}</summary>
          {result.pairs.map(([a,b]) => <p key={a.text} lang="en">{a.text} {format(a.score)} / {b.text} {format(b.score)}</p>)}
        </details>
        <details><summary>{t.list}</summary>
          {result.ranking.map(r => <button className="button v05-choice" key={r.id} onClick={() => select(r.id)}>
            {r.rank ?? '—'} · {format(r.combined)} <BirdNames bird={data.byId.get(r.id)!} />
          </button>)}
        </details>
      </>}
      <button className="button" onClick={() => setLoaded(undefined)}>{t.close}</button>
    </>}
  </details>
}
