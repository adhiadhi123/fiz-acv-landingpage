import { useEffect, useRef } from 'react'
import { HERO } from '../../data/content'
import { assets } from '../../data/flavours'
import { gsap, useGSAP, ScrollTrigger, EASE, scrollToId } from '../../hooks/motion'
import { useIsMobile, usePointer } from '../../hooks/useEnvironment'
import { SceneCanvas } from '../three/SceneCanvas'
import { HeroScene } from '../three/scenes'
import { Button } from '../ui/Button'
import { Wordmark } from '../ui/Wordmark'
import { HeroWordmark } from './HeroWordmark'

interface HeroProps {
  start: boolean
  reduced: boolean
  onReady: () => void
}

/** Seconds after the entrance starts: the products lead, the copy follows. */
const COPY_AT = 1.25

/** Words wrap naturally; each word keeps its own mask (italic overhang room). */
function Letters({ text }: { text: string }) {
  const words = text.split(' ')
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className="hero__word">
            {[...w].map((c, j) => (
              <span className="hero__char" key={j}>
                {c}
              </span>
            ))}
          </span>
          {i < words.length - 1 ? ' ' : null}
        </span>
      ))}
    </>
  )
}

/** The studio and copy animate independently of the approved HeroScene product choreography. */
export function Hero({ start, reduced, onReady }: HeroProps) {
  const root = useRef<HTMLElement>(null)
  // Desktop: the copy enters once the products are drawn.
  // Phones: the copy does not wait for the 3D scene - the first screen has readable content
  // immediately on slow devices (LCP).
  const mobile = useIsMobile()
  const copyStart = start || mobile
  const scroll = useRef(0)
  const pointer = usePointer()

  // hero exit progress (drives the camera dolly inside the scene)
  useEffect(() => {
    if (!root.current) return
    const st = ScrollTrigger.create({
      trigger: root.current, start: 'top top', end: 'bottom top',
      onUpdate: (s) => { scroll.current = s.progress },
    })
    return () => st.kill()
  }, [])

  // DOM choreography: studio light, then the copy once the products are moving
  useGSAP(
    () => {
      const el = root.current!
      const q = gsap.utils.selector(root)
      if (reduced) {
        gsap.set(q('[data-hero-fade]'), { opacity: 1, y: 0 })
        el.dataset.state = 'settled'
        return
      }
      // CTA and tagline fade with opacity (not visibility): they are painted before the entrance,
      // so their reveal never waits on a first raster (see hero.css)
      // 0.001, not 0: Chrome does not rasterise a fully transparent layer, which pushed the CTA's
      // first raster (glow shadow included) into the entrance as a dropped frame
      gsap.set(q('[data-hero-fade]'), { opacity: 0.001, y: 22 })
      // the studio light fades with opacity (not visibility) for the same reason: these are large
      // gradient layers whose first raster otherwise lands mid-entrance as a dropped frame
      gsap.set(q('.hero__spot'), { opacity: 0, scaleY: 0.6, transformOrigin: '50% 0%' })
      gsap.set(q('.hero__floor, .hero__halo'), { opacity: 0 })
      // headline: every line rises from behind its mask with a slight skew settle
      gsap.set(q('.hero__line-i'), { yPercent: (i: number) => (i === 0 ? 118 : 132), rotate: 2.5 })
      if (!copyStart) return
      const headlineAt = mobile && !start ? 0.35 : COPY_AT
      const tl = gsap.timeline({ delay: 0.05 })
      tl.call(() => { el.dataset.state = 'playing' }, [], 0)
        .addLabel('studio', 0)
        .addLabel('copy', mobile && !start ? 0.5 : COPY_AT + 0.35)
        .to(q('.hero__spot'), { opacity: 1, scaleY: 1, duration: 2.2, ease: EASE.out }, 'studio')
        .to(q('.hero__floor, .hero__halo'), { opacity: 1, duration: 2.4, ease: 'power2.out' }, 'studio+=0.2')
        .to(q('.hero__line-i'), { yPercent: 0, rotate: 0, duration: 1.25, stagger: 0.11, ease: EASE.out }, headlineAt - 0.05)
        .to(q('[data-hero-fade]'), { opacity: 1, y: 0, duration: 1.1, ease: EASE.out, stagger: 0.08 }, 'copy')
        .call(() => { el.dataset.state = 'settled' }, [], '>')

      // scroll: copy lifts away while the camera dollies through the products
      gsap.to(q('.hero__content'), { y: -80, autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: el, start: '25% top', end: '80% top', scrub: true } })
    },
    { scope: root, dependencies: [copyStart, reduced] },
  )

  return (
    <section ref={root} id="beginning" className="hero" aria-labelledby="hero-title" data-state="idle">
      <div className="hero__bg" aria-hidden="true">
        <div className="hero__spot" />
        <div className="hero__halo" />
        <div className="hero__floor" />
      </div>
      <HeroWordmark reduced={reduced} />
      <Wordmark className="hero__corner-mark" />

      <SceneCanvas
        eager
        className="hero__canvas"
        label="FIZ Green Apple tube at the centre, framed by Strawberry, Blueberry, Orange, Pineapple, Grape and Lemon Ginger tubes"
        fog={['#000000', 12, 30]}
        fallback={
          <div className="hero__fallback">
            <img src={assets('green-apple').pack} alt="FIZ Green Apple Apple Cider Vinegar Tablets" />
          </div>
        }
      >
        <HeroScene start={start} reduced={reduced} scrollRef={scroll} pointerRef={pointer} onReady={onReady} />
      </SceneCanvas>

      <div className="hero__copy-shade" aria-hidden="true" />
      <div className="hero__content">
        <div className="hero__heading">
          <p className="hero__eyebrow" data-hero-fade>
            <span className="hero__mask">
              <span className="hero__mask-i">{HERO.eyebrow}</span>
            </span>
          </p>
          <h1 id="hero-title" className="hero__title">
            <span className="sr-only">{HERO.headline.join(' ')}</span>
            <span className="hero__line hero__line--1" aria-hidden="true">
              <span className="hero__line-i">
                <Letters text={HERO.headline[0]} />
              </span>
            </span>
            <span className="hero__line hero__line--2" aria-hidden="true">
              <span className="hero__line-i">
                <span className="hero__box">
                  <span className="hero__box-text">{HERO.headline[1]}</span>
                </span>
              </span>
            </span>
          </h1>
        </div>
        <div className="hero__actions">
          <p className="hero__support" data-hero-fade>
            <span className="hero__mask">
              <span className="hero__mask-i">{HERO.support}</span>
            </span>
          </p>
          <p className="hero__tagline" data-hero-fade>{HERO.tagline}</p>
          <div className="hero__cta" data-hero-fade>
            <Button onClick={() => scrollToId('evolution')} icon="down">
              {HERO.cta}
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
