import { useRef, useState } from 'react'
import { MOMENT } from '../../data/content'
import { gsap, useGSAP, getLenis, scrollToY, scrollY } from '../../hooks/motion'
import { useSectionProgress } from '../../hooks/useEnvironment'
import { FrameSequence } from '../cgi/FrameSequence'
import { Beat, ChapterMark, Words, beatIn } from '../animation/Chapter'
import { Button } from '../ui/Button'

/** The CGI film (awakening -> spark -> reveal) runs over this part of the section */
const SEQ_TO = 0.92
/** Step windows: The Awakening (contact), The Spark (fizz), The Reveal (colour) */
const STEPS: [number, number][] = [
  [0.23, 0.37],
  [0.4, 0.63],
  [0.67, 0.9],
]
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Pull back as the underwater camera moves closer to the tablet. */
const mobileFrameWidth = (progress: number) => {
  const t = clamp((progress - 0.16) / 0.18)
  return 1.9 - 0.6 * t * t * (3 - 2 * t)
}

/**
 * Chapter 05 - "Inside the Fizz". One continuous slow-motion macro film (Blender Cycles):
 * a tablet approaches the water, the camera dives through the surface, bubbles stream from the
 * tablet, and green-apple colour diffuses through the water. The words arrive like film subtitles.
 */
export function Moment({ reduced }: { reduced: boolean }) {
  const root = useRef<HTMLElement>(null)
  const seq = useRef(0)
  const stepRef = useRef(-1)
  const [step, setStep] = useState(-1)

  useSectionProgress(root, (p) => {
    seq.current = clamp(p / SEQ_TO)
    const s = STEPS.findIndex(([a, b]) => p >= a && p < b)
    if (s !== stepRef.current) {
      stepRef.current = s
      setStep(s)
    }
  })

  useGSAP(
    () => {
      const q = gsap.utils.selector(root)
      if (!reduced) {
        gsap.fromTo(q('.moment__title .w__i, .moment__title .chap-mark'), { yPercent: 110, opacity: 0 }, {
          yPercent: 0, opacity: 1, duration: 1.4, stagger: 0.06, ease: 'expo.out',
          scrollTrigger: { trigger: root.current, start: 'top 70%', toggleActions: 'play none none reverse' },
        })
      }
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: true },
      })
      tl.set({}, {}, 1)
      tl.to(q('.moment__title'), { autoAlpha: 0, y: reduced ? 0 : -40, duration: 0.03, ease: 'power2.in' }, 0.045)
      // subtitles: one line on screen at a time
      // (each exit takes 0.025 of the timeline; the next line starts once it has gone)
      beatIn(tl, q, 'small', 0.05, 0.072, reduced)
      beatIn(tl, q, 'line0', 0.098, 0.115, reduced)
      beatIn(tl, q, 'line1', 0.141, 0.158, reduced)
      beatIn(tl, q, 'line2', 0.184, 0.205, reduced)
      beatIn(tl, q, 'turn', 0.19, 0.235, reduced)
      STEPS.forEach(([a, b], i) => beatIn(tl, q, `step${i}`, a, b - 0.02, reduced))
      beatIn(tl, q, 'outro', 0.915, undefined, reduced)
      tl.fromTo(q('.moment__shade'), { opacity: 0 }, { opacity: 1, duration: 0.05 }, 0.9)
      tl.fromTo(q('.moment-meter__fill'), { scaleY: 0 }, { scaleY: 1, duration: SEQ_TO }, 0)
    },
    { scope: root, dependencies: [reduced] },
  )

  /** Replays the film: back to the first frame, then a slow glide (any wheel/touch input takes over). */
  const play = () => {
    const el = root.current
    if (!el) return
    const top = el.getBoundingClientRect().top + scrollY()
    const end = top + (el.offsetHeight - window.innerHeight) * SEQ_TO
    const lenis = getLenis()
    if (!lenis || reduced) {
      scrollToY(top, undefined, reduced)
      return
    }
    lenis.scrollTo(top, {
      duration: 1.2,
      onComplete: () => lenis.scrollTo(end, { duration: 9, easing: (t: number) => t }),
    })
  }

  return (
    <section ref={root} id="moment" className="cine moment" style={{ height: '620vh' }} aria-labelledby="moment-title">
      <div className="cine__stage">
        <FrameSequence
          name="moment"
          progress={seq}
          className="cine__film moment__film"
          label="Slow-motion macro: an effervescent tablet meets the water, sinks in a stream of bubbles, and green-apple colour spreads through the water"
          focus={[0.5, 0.42]}
          portraitFit={0.58}
          mobileFrameWidth={mobileFrameWidth}
          smoothing={0.18}
        />
        <div className="cine__vignette" aria-hidden="true" />
        <div className="moment__shade" aria-hidden="true" />

        <div className="moment__title">
          <ChapterMark index="05" label="The Moment of Transformation" kicker="Chapter Four — From Ordinary to Extraordinary" className="chap-mark--center" />
          <h2 id="moment-title" className="display display--center">
            <span className="display__line display__line--italic">
              <Words text={MOMENT.headline[0]} />
            </span>
          </h2>
        </div>

        <Beat id="small" className="beat--subtitle">
          <p className="subtitle subtitle--lead">
            <Words text={MOMENT.intro} />
          </p>
        </Beat>
        {MOMENT.lines.map((l, i) => (
          <Beat key={l} id={`line${i}`} className="beat--subtitle">
            <p className="subtitle">
              <Words text={l} />
            </p>
          </Beat>
        ))}
        <Beat id="turn" className="beat--top">
          <p className="quote quote--turn">
            <Words text={MOMENT.turn} />
          </p>
        </Beat>

        {MOMENT.steps.map((s, i) => (
          <Beat key={s.name} id={`step${i}`} className="beat--caption">
            <div className="caption">
              <span className="caption__n" data-fade>
                0{i + 1}
              </span>
              <div>
                <h3 className="caption__name">
                  <Words text={s.name} />
                </h3>
                <p className="prose" data-fade>
                  {s.text}
                </p>
              </div>
            </div>
          </Beat>
        ))}

        <Beat id="outro" className="beat--center beat--interactive">
          <p className="quote quote--closing">
            <Words text={MOMENT.outro[0]} />
            <br />
            <Words text={MOMENT.outro[1]} />
          </p>
          <p className="prose prose--lg prose--center" data-fade>
            {MOMENT.emphasis}
          </p>
          <div data-fade className="beat__cta">
            <Button onClick={play}>{MOMENT.cta}</Button>
          </div>
        </Beat>

        <div className="moment-meter" aria-hidden="true">
          <div className="moment-meter__track">
            <i className="moment-meter__fill" />
          </div>
          <ol>
            {MOMENT.steps.map((s, i) => (
              <li key={s.name} className={i === step ? 'is-active' : ''}>
                {s.name}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
