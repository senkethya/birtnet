import { useLayoutEffect, useRef, useState, type ReactNode, type KeyboardEvent, type PointerEvent } from 'react'
import { adjustCrop, fullImage, pixelDelta, type Crop, type Handle, type Size } from '../modules/identification/crop'
import type { labels } from './labels'
import './crop.css'

type Copy = typeof labels[keyof typeof labels]

interface Props {
  t: Copy
  src: string
  image: Size
  crop?: Crop
  apply: (crop?: Crop) => void
  cancel: () => void
}

interface Drag {
  id: number
  handle: Handle
  rect: Crop
  x: number
  y: number
}

function frame({ width, height }: Size) {
  return { width: 'min(100%, ' + width + 'px, calc(var(--frame-limit, 60vh) * ' + width / height + '))', aspectRatio: width + '/' + height }
}

// Clip the original object URL for display only. Inference always reads the File.
export function CropPreview({ src, image, crop, alt }: { src: string, image: Size, crop: Crop, alt: string }) {
  return <span className="crop-preview" style={frame(crop)}>
    <img src={src} alt={alt} style={{
      width: image.width / crop.width * 100 + '%',
      left: -crop.x / crop.width * 100 + '%', top: -crop.y / crop.height * 100 + '%',
    }} />
  </span>
}

export function CropDialog({ title, close, cancel, children }: {
  title: string
  close: string
  cancel: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    // Reserve only the scrollbar space this page actually uses.
    const root = document.documentElement
    const { overflow, paddingRight } = root.style
    const gutter = window.innerWidth - root.clientWidth
    if (gutter) root.style.paddingRight = gutter + 'px'
    root.style.overflow = 'hidden'
    element.showModal()
    return () => {
      element.close()
      root.style.overflow = overflow
      root.style.paddingRight = paddingRight
    }
  }, [])

  return <dialog ref={dialog} className="crop-dialog" aria-labelledby="crop-title" onCancel={cancel}>
    <div className="crop-title">
      <h2 id="crop-title">{title}</h2>
      <button className="button" aria-label={close} onClick={cancel}>×</button>
    </div>
    {children}
  </dialog>
}

export function CropEditor({ src, image, crop, apply, cancel, t }: Props) {
  const [rect, setRect] = useState(() => crop ?? fullImage(image))
  const drag = useRef<Drag | null>(null)
  const handles = ['move', 'nw', 'ne', 'sw', 'se'] as const

  function start(event: PointerEvent<HTMLButtonElement>, handle: Handle) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { handle, rect, id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const origin = drag.current
    if (!origin || origin.id !== event.pointerId) return
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const dx = pixelDelta(event.clientX - origin.x, bounds.width, image.width)
    const dy = pixelDelta(event.clientY - origin.y, bounds.height, image.height)
    setRect(adjustCrop(origin.rect, image, origin.handle, dx, dy))
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null
  }

  function nudge(event: KeyboardEvent, handle: Handle) {
    const step = event.shiftKey ? 10 : 1
    const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
    const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
    if (!dx && !dy) return
    event.preventDefault()
    setRect(adjustCrop(rect, image, handle, dx, dy))
  }

  function confirm() {
    apply(rect.width === image.width && rect.height === image.height ? undefined : rect)
  }

  const position = {
    left: rect.x / image.width * 100 + '%', top: rect.y / image.height * 100 + '%',
    width: rect.width / image.width * 100 + '%', height: rect.height / image.height * 100 + '%',
  }
  return <div className="crop-editor" onKeyDown={event => { if (event.key === 'Escape') cancel() }}>
    <p id="crop-help">{t.cropHelp}</p>
    <div className="crop-board">
      <div className="crop-frame" style={frame(image)} onPointerMove={move}
        onLostPointerCapture={finish} onPointerCancel={finish} onPointerUp={finish}>
        <img src={src} draggable={false} alt={t.preview} />
        <div className="crop-mask"><div style={position} /></div>
        <div className="crop-selection" style={position}>
          {handles.map(handle => <button key={handle} className={'crop-handle ' + handle}
            aria-label={t[handle]} aria-describedby="crop-help" autoFocus={handle === 'move'}
            onPointerDown={event => start(event, handle)} onKeyDown={event => nudge(event, handle)} />)}
        </div>
      </div>
    </div>
    <p className="crop-size" aria-live="polite">{rect.width} × {rect.height} px</p>
    <div className="crop-actions">
      <button className="button primary" onClick={confirm}>{t.applyCrop}</button>
      <button className="button" onClick={() => setRect(fullImage(image))}>{t.resetCrop}</button>
      <button className="button" onClick={cancel}>{t.cancel}</button>
    </div>
  </div>
}
