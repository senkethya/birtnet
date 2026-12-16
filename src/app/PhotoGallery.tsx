import { useLayoutEffect, useRef, useState } from 'react'
import type { Bird, GalleryPhoto } from '../modules/bird/catalogue'
import type { Copy } from './Directory'
import { BirdNames } from '../shared/BirdNames'
import { PerchedBird } from './PerchedBird'

const base = import.meta.env.BASE_URL + 'directory/'

function Credit({ rights, t }: { rights: GalleryPhoto['rights'], t: Copy }) {
  const { photographer, copyright, license } = rights
  return <div className="credit">{[
    photographer && t.photographer + ' · ' + photographer,
    copyright && t.copyright + ' · ' + copyright,
    license,
  ].filter(Boolean).join('  /  ') || t.uncredited}</div>
}

function Photograph({ file, name, t, lazy }: { file: string, name: string, t: Copy, lazy?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed && lazy) return <PerchedBird />
  return failed ? <span role="status">{t.photoError}</span> :
    <img loading={lazy ? 'lazy' : undefined} src={base + file} alt={name} onError={() => setFailed(true)} />
}

interface GalleryProps { bird: Bird, t: Copy }
interface ViewerProps extends GalleryProps { index: number, select: (index: number) => void, close: () => void }

function Viewer({ bird, t, index, select, close }: ViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const photo = bird.gallery[index]
  const count = bird.gallery.length
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  useLayoutEffect(() => {
    const box = stage.current!
    box.scrollTo((box.scrollWidth - box.clientWidth) / 2, (box.scrollHeight - box.clientHeight) / 2)
  }, [zoom, index])

  function move(delta: number) {
    setZoom(1)
    select((index + count + delta) % count)
  }

  return <dialog ref={dialog} className="viewer" aria-label={t.gallery} onCancel={close}
    onKeyDown={event => {
      if (count > 1 && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault()
        move(event.key === 'ArrowLeft' ? -1 : 1)
      }
    }}>
    <div className="viewer-bar">
      <BirdNames bird={bird} />
      <button className="button" aria-label={t.close} onClick={close}>×</button>
    </div>
    <div ref={stage} className="stage">
      <div style={{ width: zoom * 100 + '%', height: zoom * 100 + '%' }} className={zoom > 1 ? 'zoomed' : ''}>
        <Photograph key={photo.id} file={photo.large} name={bird.englishName} t={t} />
      </div>
    </div>
    <div className="viewer-controls">
      {count > 1 && <button className="button" aria-label={t.previous} onClick={() => move(-1)}>‹</button>}
      <button className="button" aria-label={t.zoomOut} disabled={zoom === 1} onClick={() => setZoom(zoom - 1)}>−</button>
      <span aria-live="polite">{index + 1} / {count}</span>
      <button className="button" aria-label={t.zoomIn} disabled={zoom === 3} onClick={() => setZoom(zoom + 1)}>+</button>
      {count > 1 && <button className="button" aria-label={t.next} onClick={() => move(1)}>›</button>}
    </div>
    <Credit rights={photo.rights} t={t} />
  </dialog>
}

export function PhotoGallery({ bird, t, comparison = false }: GalleryProps & { comparison?: boolean }) {
  const [index, select] = useState(0)
  const [open, setOpen] = useState(false)
  const photo = bird.gallery[index]
  if (!photo) return <div className="gallery panel empty"><PerchedBird /><p>{t.noPhoto}</p></div>

  return <section className="gallery" aria-label={t.gallery}>
    <button className="photo-preview" aria-label={t.full} onClick={() => setOpen(true)}>
      {!open && <Photograph key={photo.id} file={photo.preview} name={bird.englishName} t={t} />}
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>
      </svg>
    </button>
    {comparison && bird.gallery.length > 1 && <div className="photo-steps">
      <button className="button" aria-label={t.previous}
        onClick={() => select((index + bird.gallery.length - 1) % bird.gallery.length)}>‹</button>
      <span aria-live="polite">{index + 1}/{bird.gallery.length}</span>
      <button className="button" aria-label={t.next}
        onClick={() => select((index + 1) % bird.gallery.length)}>›</button>
    </div>}
    <Credit rights={photo.rights} t={t} />
    {!comparison && bird.gallery.length > 1 && <div className="filmstrip">
      {bird.gallery.map((item, i) => <button key={item.id} aria-label={t.gallery + ' ' + (i + 1)}
        aria-pressed={index === i} onClick={() => select(i)}>
        <Photograph lazy file={item.thumbnail} name="" t={t} />
      </button>)}
    </div>}
    {open && <Viewer bird={bird} t={t} index={index} select={select} close={() => setOpen(false)} />}
  </section>
}
