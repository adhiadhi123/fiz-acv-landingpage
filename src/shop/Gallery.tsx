import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { Flavour } from '../data/flavours'
import { galleryImage, GALLERY_SHOTS } from './galleryAssets'

export function Gallery({ flavour }: { flavour: Flavour }) {
  const slides = GALLERY_SHOTS
  const [index, setIndex] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [inspecting, setInspecting] = useState(false)
  const inspector = useRef<HTMLDialogElement>(null)
  const inspectButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const slide = slides[index]
  const src = galleryImage(flavour.id, slide.file)
  const alt = `FIZ ${flavour.name}. ${slide.description}`

  const select = (next: number) => {
    setZoomed(false)
    setIndex((next + slides.length) % slides.length)
  }
  const navigateKeys = (event: KeyboardEvent) => {
    switch (event.key) {
      case 'ArrowLeft': select(index - 1); break
      case 'ArrowRight': select(index + 1); break
      case 'Home': select(0); break
      case 'End': select(slides.length - 1); break
      default: return
    }
    event.preventDefault()
  }
  const pointerStart = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return
    touchStart.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const pointerEnd = (event: PointerEvent) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const distance = event.clientX - start.x
    if (Math.abs(distance) > 40 && Math.abs(distance) > Math.abs(event.clientY - start.y)) {
      select(index + (distance > 0 ? -1 : 1))
    }
  }
  const controls = (
    <div className="gallery-arrows">
      <button type="button" className="shop-icon" aria-label="Previous image" onClick={() => select(index - 1)}>
        <ChevronLeft size={19} aria-hidden="true" />
      </button>
      <button type="button" className="shop-icon" aria-label="Next image" onClick={() => select(index + 1)}>
        <ChevronRight size={19} aria-hidden="true" />
      </button>
    </div>
  )

  return (
    <section className="gallery" aria-label={`FIZ ${flavour.name} product gallery`} onKeyDown={navigateKeys}>
      <div className="gallery-stage">
        <div className="gallery-stage__swipe" onPointerDown={pointerStart} onPointerUp={pointerEnd}
          onPointerCancel={() => { touchStart.current = null }}>
          <div className="gallery-slide" key={slide.file}>
            <img className="gallery-picture" src={src} alt={alt} width="1200" height="1200"
              decoding="async" draggable={false} fetchPriority={index === 0 ? 'high' : 'auto'} />
          </div>
        </div>
        <button ref={inspectButton} type="button" className="shop-icon gallery-expand" aria-label="Inspect image fullscreen"
          aria-haspopup="dialog" aria-controls="gallery-inspector"
          onClick={() => { setInspecting(true); inspector.current?.showModal(); closeButton.current?.focus() }}>
          <Maximize2 size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="gallery-caption">
        <p role="status" aria-atomic="true"><span>{index + 1} / {slides.length}</span>{slide.label}</p>
        {controls}
      </div>
      <div className="gallery-thumbs" role="group" aria-label="Gallery thumbnails">
        {slides.map((item, position) => (
          <button key={item.file} type="button" onClick={() => select(position)}
            aria-label={item.label} aria-current={position === index ? 'true' : undefined} title={item.label}>
            <img src={galleryImage(flavour.id, item.file, true)} alt="" width="180" height="180"
              loading="lazy" decoding="async" />
          </button>
        ))}
      </div>

      <dialog ref={inspector} id="gallery-inspector" className="shop-dialog inspection" aria-labelledby="inspection-title"
        data-lenis-prevent onClose={() => { setInspecting(false); setZoomed(false); inspectButton.current?.focus({ preventScroll: true }) }}>
        <header className="inspection__head">
          <h2 id="inspection-title">{slide.label} <span>{index + 1} / {slides.length}</span></h2>
          <div className="inspection__controls">
            {controls}
            <button type="button" className="shop-icon" aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
              aria-pressed={zoomed} onClick={() => setZoomed(!zoomed)}>
              {zoomed ? <ZoomOut size={19} aria-hidden="true" /> : <ZoomIn size={19} aria-hidden="true" />}
            </button>
            <button ref={closeButton} type="button" className="shop-icon" aria-label="Close image inspection"
              onClick={() => inspector.current?.close()}><X size={22} aria-hidden="true" /></button>
          </div>
        </header>
        <div className={`inspection__viewport${zoomed ? ' is-zoomed' : ''}`} key={`${slide.file}-${zoomed}`}
          tabIndex={zoomed ? 0 : undefined} onKeyDown={(event) => { if (zoomed) event.stopPropagation() }}
          aria-label={zoomed ? 'Scrollable zoomed image' : undefined}>
          <div className="gallery-slide">
            {inspecting && <img className="gallery-picture" src={src} alt={alt} width="1200" height="1200" decoding="async" draggable={false} />}
          </div>
        </div>
      </dialog>
    </section>
  )
}
