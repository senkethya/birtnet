import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type MouseEvent } from 'react'
import { Installer, changed, initialInstall } from '../infrastructure/installer'
import { initial, Runtime } from './runtime'
import { saveTheme, isTheme, type Theme } from '../infrastructure/theme'
import { Suggestions } from './Suggestions'
import { downloadProgress, downloadSize } from './format'
import { Preview } from './Preview'
import { Directory } from './Directory'
import { catalogue } from '../infrastructure/catalogue'
import type { Crop, Size } from '../modules/identification/crop'
import { CropDialog, CropEditor, CropPreview } from './CropEditor'
import { labels } from './labels'
import { About } from './About'
import { aboutContent } from './aboutContent'

const Research = import.meta.env.DEV ? lazy(() => import('./ResearchWorkspace')) : null

function seconds(ms: number) {
  return (ms / 1000).toFixed(2) + ' s'
}

function isAboutPath() {
  return typeof window !== 'undefined' && /^\/about\/?$/.test(window.location.pathname)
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

  const header = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = header.current
    if (!element) return
    // Navigation can wrap differently after a language, font or viewport change.
    const root = document.documentElement
    const measureHeader = () => {
      root.style.setProperty('--header-height', element.getBoundingClientRect().height + 'px')
    }
    measureHeader()
    const observer = new ResizeObserver(measureHeader)
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--header-height')
    }
  }, [])

  const photoSection = useRef<HTMLElement>(null)
  const aboutHeading = useRef<HTMLHeadingElement>(null)
  const returnLink = useRef<HTMLAnchorElement | null>(null)
  const [editing, setEditing] = useState(false)
  const [fromResults, setFromResults] = useState(false)
  const [route, setRoute] = useState(() => typeof window === 'undefined' ? '' : window.location.hash)
  const [about, setAbout] = useState(isAboutPath)
  const lastLocation = useRef(typeof window === 'undefined' ? '' : window.location.href)
  const directory = !about && (route === '#directory' || route.startsWith('#directory?') || route.startsWith('#directory/'))
  const detailId = route.startsWith('#directory/') ? route.split('?')[0].slice('#directory/'.length) : undefined
  const review = import.meta.env.DEV && !research && !about && route === '#review'
  const identificationHidden = directory || about || review

  const navigate = useCallback(function navigate() {
    if (lastLocation.current === window.location.href) return
    lastLocation.current = window.location.href
    setFromResults(returnLink.current?.hash === window.location.hash)
    setEditing(false)
    setRoute(window.location.hash)
    setAbout(isAboutPath())
    window.scrollTo(0, 0)
  }, [])

  function filterDirectory(hash: string, replace: boolean) {
    if (window.location.hash === hash) return
    if (replace) window.history.replaceState(null, '', hash)
    else window.history.pushState(null, '', hash)
    lastLocation.current = window.location.href
    setRoute(hash)
  }

  function followAboutLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = event.currentTarget.href
    event.preventDefault()
    if (target === window.location.href) {
      window.scrollTo(0, 0)
      aboutHeading.current?.focus({ preventScroll: true })
      return
    }
    window.history.pushState(null, '', target)
    navigate()
  }

  useEffect(() => {
    const restoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    window.addEventListener('hashchange', navigate)
    window.addEventListener('popstate', navigate)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('popstate', navigate)
      window.history.scrollRestoration = restoration
    }
  }, [navigate])

  useLayoutEffect(() => {
    const link = returnLink.current
    if (!identificationHidden && link) {
      link.focus({ preventScroll: true })
      link.scrollIntoView({ block: 'center' })
    }
    if (!fromResults) returnLink.current = null
  }, [identificationHidden, fromResults])

  useLayoutEffect(() => {
    if (about) aboutHeading.current?.focus({ preventScroll: true })
  }, [about])

  const [language, setLanguage] = useState<'en' | 'km'>('en')
  const t = labels[language]
  const aboutLabel = aboutContent[language].nav
  const [state, setState] = useState(initial)
  const [runtime] = useState(() => new Runtime(setState))
  const [installation, setInstallation] = useState(initialInstall)
  const [installer] = useState(() => new Installer(setInstallation))
  const { phase, installed, available, total, received } = installation
  const update = installed && available && changed(installed, available)
  const transferring = phase === 'downloading' || phase === 'verifying'
  const incomplete = !research && installed && (installed.protocol !== 3 || installation.coverage?.all.count !== 711)
  const picker = useRef<HTMLInputElement>(null)
  const [gpu, setGpu] = useState(false)
  const [file, setFile] = useState<File>()
  const [preview, setPreview] = useState('')
  const [image, setImage] = useState<Size>()
  const [crop, setCrop] = useState<Crop>()
  const [invalid, setInvalid] = useState(false)
  const { status, result } = state
  const busy = status !== 'ready' && status !== 'idle'

  useEffect(() => () => runtime.reset(), [runtime])
  useEffect(() => {
    if (identificationHidden) {
      installer.cancel()
      return
    }
    function inspect() { void installer.inspect() }
    inspect()
    window.addEventListener('online', inspect)
    return () => window.removeEventListener('online', inspect)
  }, [identificationHidden, installer])
  useEffect(() => {
    if (!identificationHidden && (state.error === 'assets' || state.error === 'runtime')) void installer.inspect()
  }, [identificationHidden, installer, state.error])
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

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
  const comparing = !research
  const progress = downloadProgress(received, total)

  const guidance = <section className="guidance">
    <div>
      <h2>{t.discover}</h2>
      <p>{t.learn}</p>
      <p>{t.fieldSkills}</p>
    </div>
    <div>
      <p><strong>{t.companion}</strong></p>
      <p>{t.disclaimer}</p>
    </div>
  </section>
  const cropAction = {
    disabled: !image || busy,
    onClick: () => setEditing(true),
  }
  const identifyAction = {
    disabled: !!(research && result) || !file || !image || busy || !installed || !!incomplete || !!phase,
    onClick: () => file && runtime.identify(file, research ? false : 'all', crop, gpu ? 'webgpu' : 'wasm', !research),
  }
  const actions = <>
    {(image || comparing) && <div className="crop-actions">
      <button className="button" {...cropAction}>
        <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2v16h16M2 6h16v16"/></svg>
        {crop ? t.editCrop : t.crop}
      </button>
      {(crop || comparing) && <button className="button" disabled={!crop || busy} onClick={() => applyCrop()}>{t.original}</button>}
    </div>}
    <button className="button primary identify" {...identifyAction}>
      {status === 'running' ? t.running : t.identify}
    </button>
  </>
  const editor = editing && image && <CropEditor src={preview} image={image} crop={crop} t={t}
    apply={applyCrop} cancel={() => setEditing(false)} />
  const quickActions = comparing && !!preview
  const Picker = quickActions ? 'div' : 'label'
  const photo = (
    <section className="source-photo" ref={photoSection} tabIndex={-1}>
      <h2>{t.photoTitle}</h2>
      {research && editor ? editor : <>
        <Picker className={'picker panel' + (preview ? ' selected' : '')}>
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" onChange={select}
            hidden={quickActions} disabled={busy} aria-label={t.choose} />
          {crop && image ? <CropPreview image={image} crop={crop} src={preview} alt={t.cropped} />
            : preview ? <img src={preview} alt={t.preview} onError={rejectPhoto}
              onLoad={({ currentTarget }) => setImage({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })} /> :
            <svg className="icon" viewBox="0 0 48 48" aria-hidden="true">
              <rect x="5" y="7" width="38" height="34" rx="5"/>
              <circle cx="17" cy="18" r="4"/>
              <path d="m6 35 9-8 6 5 11-12 11 12"/>
            </svg>}
          {!quickActions && <span className="button">{preview ? t.change : t.choose}</span>}
          {!preview && <span className="formats">JPEG, PNG, WebP</span>}
          {quickActions && <div className="photo-actions">
            <button className="button" {...cropAction}>{t.en ? 'Crop' : 'កាត់'}</button>
            <button className="button primary" {...identifyAction}>{t.en ? t.identify : 'សម្គាល់'}</button>
          </div>}
        </Picker>
        {!comparing && actions}
      </>}
    </section>
  )

  const error = invalid ? 'photo' : state.error
  return (
    <div lang={language}>
      <header ref={header}>
        <nav className="container" aria-label={t.features}>
          <strong className="brand">
            <svg viewBox="0 0 40 40" aria-hidden="true">
              <path fill="currentColor" d="M1 6Q16 8 23 18Q25 8 33 12L39 16L34 17Q30 32 17 31L5 36L12 26Q6 23 4 16L16 21Q5 14 1 6Z"/>
              <circle cx="30" cy="15" r="1.4" className="eye" />
            </svg>BirdNet
          </strong>
          <div className={research ? 'pages' : 'pages public-pages'}>
            <a href={research || about ? '/#identify' : '#identify'} onClick={about ? followAboutLink : undefined}
              aria-current={!research && !identificationHidden ? 'page' : undefined}>{t.identify}</a>
            <a href={research || about ? '/#directory' : '#directory'} onClick={about ? followAboutLink : undefined}
              aria-current={directory ? 'page' : undefined}>{t.directory}</a>
            {!research && <a href="/about" onClick={followAboutLink} aria-current={about ? 'page' : undefined}>{aboutLabel}</a>}
            {import.meta.env.DEV && !research && <a href={about ? '/#review' : '#review'} aria-current={review ? 'page' : undefined}>{t.en ? 'Review' : 'ពិនិត្យ'}</a>}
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
        {review && <Preview t={t}/>}
        {directory && <Directory search={route.includes('?') ? route.slice(route.indexOf('?')) : ''} onFilter={filterDirectory} repository={catalogue} t={t} language={language} detailId={detailId} fromResults={fromResults} />}
        {about && <About repository={catalogue} language={language} t={t} heading={aboutHeading} />}
        <div className={comparing ? "official-identify" : undefined} hidden={identificationHidden}>
          <h1>{import.meta.env.DEV && research ? 'AI Research' : t.title}</h1>
          <p className="privacy">
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
            {t.private}
          </p>
          <div className="settings panel">
            <section className="runtime" aria-label="BioCLIP 2">
              <div>
                <strong>BioCLIP 2 {research && <small className="badge">INT8</small>}</strong>
                <p role="status"><span className="indicator" data-status={display} />{t[display]}
                  {research && status !== 'idle' && ' · ' + state.provider.toUpperCase()}
                  {research && state.loadMs !== undefined && ' · ' + t.loaded + ' ' + seconds(state.loadMs)}
                </p>
                {state.fallback && state.loadMs !== undefined && <p>{t.fallback}</p>}
                {phase === 'downloading' && (progress ? <>
                  <progress max={total} value={received} aria-label={t.downloading} />
                  <p className="transfer"><strong>{progress.percentage}</strong> {progress.amount}</p>
                </> : <progress aria-label={t.downloading} />)}
                {update && !phase && <p className="badge">{t.update}</p>}
                {installed && installation.retained === false && <p>{t.eviction}</p>}
                {import.meta.env.DEV && (comparing || installed) && <p>{t.devOnly}</p>}
                {installation.error && <p role="alert">
                  {update && installation.error === 'corrupt' ? t.updateFailed : t[installation.error]}
                </p>}
              </div>
              {(comparing || status === 'idle') && <label className="check gpu" hidden={status !== 'idle'}>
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
            {incomplete && <p role="alert">{t.fullRequired}</p>}
            {comparing && <div className="comparison-actions">
              <button className="button" disabled={busy} onClick={() => picker.current?.click()}>{file ? t.change : t.choose}</button>
              {actions}
            </div>}
          </div>
          {comparing && editor && <CropDialog title={crop ? t.editCrop : t.crop} close={t.close}
            cancel={() => setEditing(false)}>{editor}</CropDialog>}
          {error && <p role="alert">{t[error]}</p>}
          <div className={comparing ? 'workspace comparing' : 'workspace'}>
            {research ? photo : guidance}
            {import.meta.env.DEV && research && Research ? (
              <Suspense fallback={<p role="status">Loading research tools…</p>}>
                <Research file={file} crop={crop} result={result} language={language} />
              </Suspense>
            ) : (
              <Suggestions t={t} reliability={result?.bioClipReliability} matches={result?.matches}
                onOpen={link => { returnLink.current = link }}
                onReject={() => {
                  runtime.clearResult()
                  requestAnimationFrame(() => {
                    photoSection.current?.focus({ preventScroll: true })
                  })
                }}>
                {photo}
              </Suggestions>
            )}
          </div>
        </div>
      </main>
      {!research && <footer className="site-footer">
        <div className="container">
          <a href="/about" onClick={followAboutLink} aria-current={about ? 'page' : undefined}>{aboutLabel}</a>
        </div>
      </footer>}
    </div>
  )
}
