import { useRef, useState } from 'react'
import { BENEFITS } from '../../data/content'
import { gsap, scrollToY, scrollY, useGSAP } from '../../hooks/motion'
import { useNearViewport } from '../../hooks/useEnvironment'
import { Words } from '../animation/Chapter'
import { CampaignImage } from './benefitMedia'

const LAND = [0.29, 0.55, 0.81]
const CUES = [0.15, 0.41, 0.67]

export function Benefits({ reduced }: { reduced: boolean }) {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const stepRef = useRef(0)
  const { near } = useNearViewport(stage)

  const select = (index: number) => {
    const section = root.current
    if (!section) return
    const range = section.offsetHeight - (stage.current?.offsetHeight ?? window.innerHeight)
    scrollToY(section.getBoundingClientRect().top + scrollY() + range * LAND[index], 1.1)
  }

  useGSAP(() => {
    if (reduced) return
    const q = gsap.utils.selector(root)
    const sync = ({ progress }: { progress: number }) => {
      const next = CUES.filter((cue) => progress >= cue).length
      if (next === stepRef.current) return
      stepRef.current = next
      setStep(next)
    }
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: true,
        onUpdate: sync, onRefresh: sync,
      },
    })

    const opening = q('.bnf__opening')
    const scenes = q('.bnf__scene')
    gsap.set(scenes, { autoAlpha: 0 })
    gsap.fromTo(q('.bnf__opening .w__i'), { yPercent: 105 }, {
      yPercent: 0, duration: 0.8, stagger: 0.06, ease: 'expo.out',
      scrollTrigger: { trigger: root.current, start: 'top 76%', toggleActions: 'play none none reverse' },
    })
    tl.fromTo(q('.bnf__fill'), { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, 0)
      .to(opening, { autoAlpha: 0, y: -20, duration: 0.08 }, 0.095)

    scenes.forEach((scene, i) => {
      const cue = CUES[i]
      const part = gsap.utils.selector(scene)
      tl.to(scene, { autoAlpha: 1, duration: 0.08 }, cue - 0.04)
        .fromTo(part('.w__i'), { yPercent: 105 }, { yPercent: 0, duration: 0.1, stagger: 0.012, ease: 'power3.out' }, cue - 0.015)
        .fromTo(part('.bnf__text'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.09 }, cue + 0.035)
      if (i < scenes.length - 1) tl.to(scene, { autoAlpha: 0, duration: 0.09 }, CUES[i + 1] - 0.055)
    })

    tl.fromTo(q('.bnf__scene--ribbons img'), { scale: 0.84, yPercent: 8, rotate: -5 },
      { scale: 1.13, yPercent: -4, rotate: 2, duration: 0.29, ease: 'sine.inOut' }, 0.115)
      .fromTo(q('.bnf__scene--balance .bnf__art'), { clipPath: 'inset(22% 37% 22% 37%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.13, ease: 'power2.out' }, 0.37)
      .fromTo(q('.bnf__scene--balance img'), { xPercent: -12, scale: 1.14 },
        { xPercent: 2, scale: 1.07, duration: 0.29, ease: 'none' }, 0.365)
      .fromTo(q('.bnf__scene--fruit img'), { xPercent: 13, yPercent: -8, scale: 1.35, rotate: 7 },
        { xPercent: -2, yPercent: 3, scale: 1.07, rotate: 0, duration: 0.32, ease: 'power2.out' }, 0.635)
  }, { scope: root, dependencies: [reduced], revertOnUpdate: true })

  return (
    <section ref={root} id="benefits" className={reduced ? 'cine bnf bnf--static' : 'cine bnf'} aria-labelledby="benefits-title">
      <div ref={stage} className="cine__stage">
        <header className="bnf__opening" inert={!reduced && step !== 0}>
          <div className="bnf__opening-art" aria-hidden="true" />
          <div className="bnf__copy">
            <h2 id="benefits-title" className="display bnf__title"><Words text={BENEFITS.headline} /></h2>
            <p className="bnf__text">{BENEFITS.intro}</p>
          </div>
        </header>

        {BENEFITS.items.map((item, i) => (
          <article key={item.art} className={'bnf__scene bnf__scene--' + item.art} inert={!reduced && step !== i + 1}>
            <div className="bnf__art" aria-hidden="true">
              <CampaignImage name={item.art} enabled={near || reduced} />
            </div>
            <div className="bnf__copy">
              <h3 className="display bnf__title"><Words text={item.label} /></h3>
              <p className="bnf__text">{item.text}</p>
            </div>
          </article>
        ))}

        {!reduced && (
          <nav className="bnf__rail" aria-label="Benefits scenes">
            <div className="bnf__track" aria-hidden="true"><i className="bnf__fill" /></div>
            {BENEFITS.items.map((item, i) => (
              <button type="button" key={item.art} aria-current={step === i + 1 ? 'step' : undefined} onClick={() => select(i)}>
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </div>
    </section>
  )
}
