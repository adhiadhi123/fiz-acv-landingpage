import type { ElementType, ReactNode } from 'react'

/**
 * Editorial typography for the cinematic chapters (02-05).
 * Text stays real, semantic, selectable HTML; words are wrapped in masks so they can rise into
 * view. Screen readers read the sentence normally (the spans carry no semantics).
 */
export function Words({ text, className, read = false }: { text: string; className?: string; read?: boolean }) {
  const parts = text.split(/(\s+)/)
  return (
    <>
      {parts.map((w, i) =>
        /^\s+$/.test(w) ? (
          ' '
        ) : (
          <span className={`w ${className ?? ''}`} key={i}>
            <span className={read ? 'r__i' : 'w__i'}>{w}</span>
          </span>
        ),
      )}
    </>
  )
}

/** A block of lines; each line is masked and can rise independently. */
export function Lines({ lines, as: Tag = 'p', className, lineClass }: { lines: readonly string[]; as?: ElementType; className?: string; lineClass?: string }) {
  return (
    <Tag className={className}>
      {lines.map((l, i) => (
        <span className={`ln ${lineClass ?? ''}`} key={i}>
          <span className="ln__i">{l}</span>
        </span>
      ))}
    </Tag>
  )
}

export function ChapterMark({ index, label, kicker, className = '' }: { index: string; label: string; kicker?: string; className?: string }) {
  return (
    <div className={`chap-mark ${className}`}>
      <span className="chap-mark__n">{index}</span>
      <span className="chap-mark__rule" aria-hidden="true" />
      <span className="chap-mark__t">{label}</span>
      {kicker && <span className="chap-mark__k">{kicker}</span>}
    </div>
  )
}

export function Beat({ children, className = '', id }: { children: ReactNode; className?: string; id: string }) {
  return (
    <div className={`beat ${className}`} data-beat={id}>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------------------------------
 * Scrubbed-timeline helpers. Timelines have duration 1 = the section's full scroll length,
 * so every position below is a fraction of the section.
 * ---------------------------------------------------------------------------------------- */
type Q = (sel: string) => Element[]

/** Beat container becomes visible at `at` and leaves at `out` (optional). */
export function beatIn(tl: gsap.core.Timeline, q: Q, id: string, at: number, out?: number, reduced = false) {
  const el = q(`[data-beat="${id}"]`)
  tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.012 }, at)
  // masked words / lines rise in a short stagger
  const inner = q(`[data-beat="${id}"] .w__i, [data-beat="${id}"] .ln__i`)
  if (inner.length && !reduced) {
    tl.fromTo(inner, { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.03, stagger: 0.035 / inner.length, ease: 'power3.out' }, at)
  } else if (inner.length) {
    tl.fromTo(inner, { opacity: 0 }, { opacity: 1, duration: 0.02, stagger: 0.02 / inner.length }, at)
  }
  const fades = q(`[data-beat="${id}"] [data-fade]`)
  if (fades.length) tl.fromTo(fades, { opacity: 0, y: reduced ? 0 : 18 }, { opacity: 1, y: 0, duration: 0.025, stagger: 0.01 }, at + 0.012)
  if (out !== undefined) beatOut(tl, q, id, out, reduced)
}

export function beatOut(tl: gsap.core.Timeline, q: Q, id: string, at: number, reduced = false) {
  const el = q(`[data-beat="${id}"]`)
  tl.to(el, { autoAlpha: 0, y: reduced ? 0 : -26, duration: 0.025, ease: 'power2.in' }, at)
}

/**
 * Reading-pace reveal: each word brightens as the scroll passes it (no movement), used for the
 * longer sentences so a paragraph never appears all at once.
 */
export function readAlong(tl: gsap.core.Timeline, q: Q, id: string, from: number, to: number, initialOpacity = 0.14) {
  // words rendered with <Words read /> (inner class r__i)
  const words = q(`[data-beat="${id}"] .r__i`)
  if (!words.length) return
  tl.fromTo(words, { opacity: initialOpacity }, { opacity: 1, duration: (to - from) / words.length, stagger: (to - from) / words.length, ease: 'none' }, from)
}
