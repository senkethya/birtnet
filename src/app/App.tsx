import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react'
import { Installer, changed, initialInstall } from '../infrastructure/installer'
import { initial, Runtime } from './runtime'
import { candidateCount } from '../modules/identification/eligibility'
import { saveTheme, isTheme, type Theme } from '../infrastructure/theme'
import { PerchedBird } from './PerchedBird'
import { Suggestions } from './Suggestions'
import { downloadProgress, downloadSize } from './format'
import { Directory } from './Directory'
import { catalogue } from '../infrastructure/catalogue'
import type { Crop, Size } from '../modules/identification/crop'
import { CropEditor, CropPreview } from './CropEditor'
import { labels } from './labels'

const Research = import.meta.env.DEV ? lazy(() => import('./Research')) : null

function seconds(ms: number) {
  return (ms / 1000).toFixed(2) + ' s'
}

export function App({ initialTheme = 'system' }: { initialTheme?: Theme }) {
  const research = import.meta.env.DEV && typeof window !== 'undefined' && window.location.pathname === '/research/identify'
  const [theme, setTheme] = useState(initialTheme)
  const [sessionOnly, setSessionOnly] = useState(false)

  function changeTheme(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value
    if (!isTheme(next)) return
    document.documentElement.dataset.theme = next
    setTheme(next)
    setSessionOnly(!saveTheme(next))
  }

  const photoSection = useRef<HTMLElement>(null)
  const returnLink = useRef<HTMLAnchorElement | null>(null)
  const [fromResults, setFromResults] = useState(false)
  const [route, setRoute] = useState(() => typeof window === 'undefined' ? '' : window.location.hash)
  const directory = route === '#directory' || route.startsWith('#directory/')
  const detailId = route.startsWith('#directory/') ? route.slice('#directory/'.length) : undefined
  useEffect(() => {
    const restoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    function navigate() {
      setFromResults(returnLink.current?.hash === window.location.hash)
      setRoute(window.location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.history.scrollRestoration = restoration
    }
  }, [])

  useLayoutEffect(() => {
    const link = returnLink.current
    if (!directory && link) {
      link.focus({ preventScroll: true })
      link.scrollIntoView({ block: 'center' })
    }
    if (!fromResults) returnLink.current = null
  }, [directory, fromResults])

  const [language, setLanguage] = useState<'en' | 'km'>('en')
  const t = labels[language]
  const [state, setState] = useState(initial)
  const [runtime] = useState(() => new Runtime(setState))
  const [installation, setInstallation] = useState(initialInstall)
  const [installer] = useState(() => new Installer(setInstallation))
  const { phase, installed, available, total, received } = installation
  const update = installed && available && changed(installed, available)
  const transferring = phase === 'downloading' || phase === 'verifying'
  const [includePotential, setIncludePotential] = useState(false)
  const [gpu, setGpu] = useState(false)
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState('')
  const [image, setImage] = useState<Size>()
  const [crop, setCrop] = useState<Crop>()
  const [editing, setEditing] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const { status, result } = state
  const busy = status !== 'ready' && status !== 'idle'

  useEffect(() => () => runtime.reset(), [runtime])
  useEffect(() => {
    if (directory) {
      installer.cancel()
      return
    }
    function inspect() { void installer.inspect() }
    inspect()
    window.addEventListener('online', inspect)
    return () => window.removeEventListener('online', inspect)
  }, [directory, installer])
  useEffect(() => {
    if (!directory && (state.error === 'assets' || state.error === 'runtime')) void installer.inspect()
  }, [directory, installer, state.error])
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function changeScope(event: ChangeEvent<HTMLInputElement>) {
    runtime.clearResult()
    setIncludePotential(event.target.checked)
  }

  function select(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0]
    event.target.value = ''
    if (!next) return
    runtime.clearResult()
    const supported = ['image/jpeg', 'image/png', 'image/webp'].includes(next.type)
    setImage(undefined)
    setCrop(undefined)
    setEditing(false)
    setPreview('')
    setInvalid(!supported)
    setFile(supported ? next : undefined)
  }

  function rejectPhoto() {
    setInvalid(true)
    setPreview('')
    setFile(undefined)
    runtime.clearResult()
  }

  function applyCrop(next?: Crop) {
    if (next !== crop) runtime.clearResult()
    setCrop(next)
    setEditing(false)
  }

  function remove() {
    runtime.reset()
    void installer.remove()
  }

  function install() {
    if (available) {
      runtime.reset()
      void installer.install()
    } else void installer.inspect()
  }

  const display = phase ?? (status === 'idle' && installed ? 'installed' : status)
  const comparing = !research && !!result?.matches.length && !editing
  const progress = downloadProgress(received, total)

  const error = invalid ? 'photo' : state.error
  return (
    <div lang={language}>
      <header>
        <nav className="container" aria-label={t.features}>
          <strong className="brand">
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <path fill="currentColor" d="M1 6Q16 8 23 18Q25 8 33 12L39 16L34 17Q30 32 17 31L5 36L12 26Q6 23 4 16L16 21Q5 14 1 6Z"/>
              <circle cx="30" cy="15" r="1.4" className="eye" />
            </svg>BirdNet
          </strong>
          <div className="pages">
            <a href={research ? "/#identify" : "#identify"} aria-current={!research && !directory ? 'page' : undefined}>{t.identify}</a>
            <a href={research ? "/#directory" : "#directory"} aria-current={directory ? 'page' : undefined}>{t.directory}</a>
            {import.meta.env.DEV && <a href="/research/identify" aria-current={research ? 'page' : undefined}>AI Research</a>}
          </div>
          <button className="button language" lang={language === 'en' ? 'km' : 'en'} onClick={() => setLanguage(language === 'en' ? 'km' : 'en')}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>
            </svg>
            {language === 'en' ? 'ខ្មែរ' : 'English'}
          </button>
          <select className="input" aria-label={t.theme} title={t.theme} value={theme} onChange={changeTheme}>
            <option value="system">{t.system}</option>
            <option value="light">{t.light}</option>
            <option value="dark">{t.dark}</option>
          </select>
        </nav>
      </header>
      <main className={research ? "container lab" : "container"}>
        {sessionOnly && <p role="status">{t.sessionOnly}</p>}
        {directory && <Directory repository={catalogue} t={t} language={language} detailId={detailId} fromResults={fromResults} />}
        <div hidden={directory}>
          <h1>{import.meta.env.DEV && research ? 'AI Research' : t.title}</h1>
          <p className="privacy">
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
            {t.private}
          </p>
          <div className="settings panel">
            <section className="runtime" aria-label="BioCLIP 2">
              <div>
                <strong>BioCLIP 2 <small className="badge">INT8</small></strong>
                <p role="status"><span className="indicator" data-status={display} />{t[display]}
                  {status !== 'idle' && ' · ' + state.provider.toUpperCase()}
                  {state.loadMs !== undefined && ' · ' + t.loaded + ' ' + seconds(state.loadMs)}
                </p>
                {state.fallback && state.loadMs !== undefined && <p>{t.fallback}</p>}
                {phase === 'downloading' && (progress ? <>
                  <progress max={total} value={received} aria-label={t.downloading} />
                  <p className="transfer"><strong>{progress.percentage}</strong> {progress.amount}</p>
                </> : <progress aria-label={t.downloading} />)}
                {update && !phase && <p className="badge">{t.update}</p>}
                {installed && installation.retained === false && <p>{t.eviction}</p>}
                {import.meta.env.DEV && installed && <p>{t.devOnly}</p>}
                {installation.error && <p role="alert">
                  {update && installation.error === 'corrupt' ? t.updateFailed : t[installation.error]}
                </p>}
              </div>
              {status === 'idle' && <label className="check gpu">
                <input type="checkbox" checked={gpu} onChange={e => setGpu(e.target.checked)} /> WebGPU
              </label>}
              {(transferring || busy) && <button className="button"
                onClick={() => transferring ? installer.cancel() : runtime.reset()}>{t.cancel}</button>}
              {!busy && !phase && <div className="model-actions">
                {(!installed || update) && <button className="button primary" onClick={install}>
                  {installation.error ? t.retry : update ? t.installUpdate : t.install}
                  {available && ' · ' + downloadSize(total)}
                </button>}
                {(installed || installation.stored) &&
                  <button className="button" onClick={remove}>{t.remove}</button>}
              </div>}
            </section>
            {!research && <label className="check scope">
              <input type="checkbox" checked={includePotential} disabled={busy}
                onChange={changeScope} />
              <span>{t.includePotential}
                <span className="count">{candidateCount(includePotential)} {t.eligible}</span>
              </span>
            </label>}
          </div>
          {error && <p role="alert">{t[error]}</p>}
          <div className={comparing ? 'workspace comparing' : 'workspace'}>
            <section ref={photoSection} tabIndex={-1}>
              <h2>{t.photoTitle}</h2>
              {editing && image ? <CropEditor src={preview} image={image} crop={crop} t={t}
                apply={applyCrop} cancel={() => setEditing(false)} /> : <>
                <label className={'picker panel' + (preview ? ' selected' : '')}>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={select}
                    disabled={busy} aria-label={t.choose} />
                  {crop && image ? <CropPreview image={image} crop={crop} src={preview} alt={t.cropped} />
                    : preview ? <img src={preview} alt={t.preview} onError={rejectPhoto}
                      onLoad={({ currentTarget }) => setImage({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })} /> :
                    <svg className="icon" viewBox="0 0 48 48" aria-hidden="true">
                      <rect x="5" y="7" width="38" height="34" rx="5"/>
                      <circle cx="17" cy="18" r="4"/>
                      <path d="m6 35 9-8 6 5 11-12 11 12"/>
                    </svg>}
                  <span className="button">{preview ? t.change : t.choose}</span>
                  {!preview && <span className="formats">JPEG, PNG, WebP</span>}
                </label>
                {image && <div className="crop-actions">
                  <button className="button" disabled={busy} onClick={() => setEditing(true)}>
                    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2v16h16M2 6h16v16"/></svg>
                    {crop ? t.editCrop : t.crop}
                  </button>
                  {crop && <button className="button" disabled={busy} onClick={() => applyCrop()}>{t.original}</button>}
                </div>}
                <button className="button primary identify" disabled={!!(research && result) || !file || !image || busy || !installed || !!phase}
                  onClick={() => file && runtime.identify(file, includePotential, crop, gpu ? 'webgpu' : 'wasm')}>
                  {status === 'running' ? t.running : t.identify}
                </button>
              </>}
            </section>
            {import.meta.env.DEV && research && Research ? (
              <Suspense fallback={<p role="status">Loading research tools…</p>}>
                <Research file={file} crop={crop} result={result} language={language} />
              </Suspense>
            ) : result ? (
              <Suggestions t={t} matches={result.matches} editing={editing}
                onOpen={link => { returnLink.current = link }}
                onReject={() => {
                  runtime.clearResult()
                  photoSection.current?.focus({ preventScroll: true })
                  photoSection.current?.scrollIntoView({ block: 'start' })
                }}>
                <p className="timings">{t.total} {seconds(result.totalMs)} · {t.inference} {seconds(result.inferenceMs)}</p>
              </Suggestions>
            ) : <section aria-live="polite">
              <h2>{t.results}</h2>
              <div className="empty panel"><PerchedBird /><p>{status === 'running' ? t.running : t.empty}</p></div>
            </section>}
          </div>
        </div>
      </main>
    </div>
  )
}
