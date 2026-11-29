import { useLayoutEffect, useRef } from 'react'
import { LOGO_PATH, LOGO_VIEWBOX } from '../../data/logo'

const outlines = LOGO_PATH.split(/(?=M)/).map((path) => path.trim())

export function HeroWordmark({ reduced }: { reduced: boolean }) {
  const root = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const svg = root.current
    if (reduced || !svg) return

    const paths = Array.from(svg.querySelectorAll<SVGPathElement>('.hero__brand-light path'))
    let perimeter = 0
    const contours = paths.map((path) => {
      const start = perimeter
      perimeter += path.getTotalLength()
      const animation = path.animate([], { duration: 3450, easing: 'linear', iterations: Infinity })
      return { path, start, animation }
    })

    let previousScale = 0
    const synchronise = () => {
      // Non-scaling strokes measure their dashes in CSS pixels. Keep the shared
      // loop length in the same space without tying its clock to layout or scroll.
      const { width, height } = svg.viewBox.baseVal
      const scale = Math.min(svg.clientWidth / width, svg.clientHeight / height)
      if (scale <= 0 || scale === previousScale) return
      previousScale = scale

      const lap = perimeter * scale
      const pulse = 340 * scale
      for (const { path, start, animation } of contours) {
        const offset = start * scale
        path.style.strokeDasharray = pulse + 'px ' + (lap - pulse) + 'px'
        const effect = animation.effect as KeyframeEffect
        effect.setKeyframes([
          { strokeDashoffset: offset + 'px' },
          { strokeDashoffset: (offset - lap) + 'px' },
        ])
      }
    }

    synchronise()
    const observer = new ResizeObserver(synchronise)
    observer.observe(svg)
    return () => {
      observer.disconnect()
      for (const { path, animation } of contours) {
        animation.cancel()
        path.style.removeProperty('stroke-dasharray')
      }
    }
  }, [reduced])

  const { width, height } = LOGO_VIEWBOX
  return (
    <svg ref={root} className="hero__wordmark" viewBox={`-12 -12 ${width + 24} ${height + 24}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hero-brand-fill" x2="0%" y2="100%">
          <stop stopColor="#20231c" />
          <stop offset="0.59" stopColor="#11140e" />
          <stop offset="1" stopColor="#080a07" />
        </linearGradient>
      </defs>
      <path d={LOGO_PATH} fill="url(#hero-brand-fill)" stroke="#30342a" strokeOpacity="0.54" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <g className="hero__brand-light" fill="none" stroke="var(--cta-bg)" strokeOpacity="0.78">
        {outlines.map((outline) => (
          <path key={outline} d={outline} strokeDasharray="0 10000" strokeDashoffset="340"
            strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  )
}
