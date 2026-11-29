import { useRef, type ElementType, type ReactNode } from 'react'
import { gsap, useGSAP, EASE } from '../../hooks/motion'

interface HeadlineProps {
  lines: readonly string[]
  as?: ElementType
  className?: string
  /** play immediately when `play` flips true instead of on scroll */
  play?: boolean
  manual?: boolean
  delay?: number
}

/**
 * Cinematic line reveal: every line rises from behind a mask with a slight skew settle.
 * Text stays real, selectable, semantic HTML (one heading element, lines as spans).
 */
export function Headline({ lines, as: Tag = 'h2', className = '', play, manual = false, delay = 0 }: HeadlineProps) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      const inner = ref.current?.querySelectorAll('.line__inner')
      if (!inner?.length) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      gsap.set(inner, { yPercent: 118, rotate: 2.5 })
      if (manual) {
        if (play) gsap.to(inner, { yPercent: 0, rotate: 0, duration: 1.25, stagger: 0.11, ease: EASE.out, delay })
        return
      }
      gsap.to(inner, {
        yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.1, ease: EASE.out, delay,
        scrollTrigger: { trigger: ref.current, start: 'top 82%', once: true },
      })
    },
    { scope: ref, dependencies: [play, manual] },
  )
  return (
    <Tag ref={ref} className={`headline ${className}`}>
      {lines.map((l, i) => (
        <span className="line" key={i}>
          <span className="line__inner">{l}</span>
        </span>
      ))}
    </Tag>
  )
}

interface RevealProps {
  children: ReactNode
  className?: string
  as?: ElementType
  stagger?: number
  y?: number
  start?: string
  id?: string
}

/** Fades & lifts direct children marked [data-r] (or all children) when scrolled into view. */
export function Reveal({ children, className, as: Tag = 'div', stagger = 0.08, y = 28, start = 'top 85%', id }: RevealProps) {
  const ref = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      if (!ref.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const marked = ref.current.querySelectorAll('[data-r]')
      const items = marked.length ? marked : ref.current.children
      gsap.from(items, {
        autoAlpha: 0, y, duration: 1.1, ease: EASE.out, stagger,
        scrollTrigger: { trigger: ref.current, start, once: true },
      })
    },
    { scope: ref },
  )
  return (
    <Tag ref={ref} className={className} id={id}>
      {children}
    </Tag>
  )
}

export function Eyebrow({ index, kicker }: { index: string; kicker: string }) {
  return (
    <div className="eyebrow" data-r>
      <span className="eyebrow__index">{index}</span>
      <span className="eyebrow__kicker">{kicker}</span>
    </div>
  )
}
