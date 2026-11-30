import { useRef, useState } from 'react'
import { EVOLUTION } from '../../data/content'
import { assets } from '../../data/flavours'
import { gsap, useGSAP, scrollToId } from '../../hooks/motion'
import { useIsMobile, useSectionProgress } from '../../hooks/useEnvironment'
import { FrameSequence } from '../cgi/FrameSequence'
import { SceneCanvas } from '../three/SceneCanvas'
import { EvolutionStage } from '../three/scenes'
import { Beat, ChapterMark, Lines, Words, beatIn, readAlong } from '../animation/Chapter'
import { Button } from '../ui/Button'

/** The CGI film (liquid -> tablet) runs over this part of the section ... */
const SEQ_TO = 0.6
/** ... then the real-time tube takes over */
const TUBE_FROM = 0.57
/** Scene starts: Traditional Liquid, Transformation, Innovation, New Generation */
const SCENES = [0, 0.19, 0.58, 0.8]
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Chapter 02 - "The Art of Transformation". Black studio. A suspended form of amber apple cider
 * vinegar slowly condenses and crystallises into an effervescent tablet (Blender Cycles film,
 * an artistic transition - not a depiction of manufacturing), then the Green Apple FIZ tube
 * emerges through a light sweep and settles in a clean studio (real-time WebGL).
 */
export function Evolution({ reduced }: { reduced: boolean }) {
  const root = useRef<HTMLElement>(null)
  const seq = useRef(0)
  const tube = useRef(0)
  const sceneRef = useRef(0)
  const [scene, setScene] = useState(0)
  const mobile = useIsMobile()

  useSectionProgress(root, (p) => {
    seq.current = clamp(p / SEQ_TO)
    tube.current = clamp((p - TUBE_FROM) / (1 - TUBE_FROM))
    const s = SCENES.filter((a) => p >= a).length - 1
    if (s !== sceneRef.current) {
      sceneRef.current = s
      setScene(s)
    }
  })

  useGSAP(
    () => {
      const q = gsap.utils.selector(root)
      if (!reduced) {
        gsap.fromTo(q('.evo__title .w__i, .evo__title .chap-mark'), { yPercent: 110, opacity: 0 }, {
          yPercent: 0, opacity: 1, duration: 1.3, stagger: 0.05, ease: 'expo.out',
          scrollTrigger: { trigger: root.current, start: 'top 70%', toggleActions: 'play none none reverse' },
        })
      }
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: true },
      })
      tl.set({}, {}, 1)
      tl.to(q('.evo__title'), { autoAlpha: 0, y: reduced ? 0 : -40, duration: mobile ? 0.02 : 0.03, ease: 'power2.in' }, mobile ? 0.075 : 0.085)
      // film hands over to the studio
      tl.fromTo(q('.evo__film'), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.05 }, 0.575)
        .fromTo(q('.evo__spot'), { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0.58)
        .fromTo(q('.evo__floor'), { opacity: 0 }, { opacity: 1, duration: 0.1 }, 0.8)

      // The first text beats share one position on phones, so each exit finishes before the next entrance.
      beatIn(tl, q, 'lines', 0.095, mobile ? 0.15 : 0.205, reduced)
      beatIn(tl, q, 'problem', mobile ? 0.175 : 0.15, mobile ? 0.215 : 0.205, reduced)
      readAlong(tl, q, 'problem', mobile ? 0.177 : 0.155, mobile ? 0.207 : 0.195, mobile ? 0.62 : undefined)
      beatIn(tl, q, 'question', mobile ? 0.24 : 0.22, 0.375, reduced)
      beatIn(tl, q, 'transform', 0.4, 0.555, reduced)
      beatIn(tl, q, 'meets', 0.66, 0.8, reduced)
      beatIn(tl, q, 'final', 0.83, undefined, reduced)

      tl.fromTo(q('.evo-line__fill'), { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0)
    },
    { scope: root, dependencies: [mobile, reduced], revertOnUpdate: true },
  )

  return (
    <section ref={root} id="evolution" className="cine evo" style={{ height: '600vh' }} aria-labelledby="evolution-title">
      <div className="cine__stage">
        <FrameSequence
          name="evolution"
          progress={seq}
          className="cine__film evo__film"
          label="Amber apple cider vinegar suspended in a black studio slowly gathers and crystallises into a speckled effervescent tablet"
          portraitFit={0.62}
          zoom={mobile ? 1 : 0.78}
          mobileFrameWidth={1.42}
        />
        <div className="evo__spot" aria-hidden="true" />
        <div className="evo__floor" aria-hidden="true" />
        <SceneCanvas
          className="cine__canvas"
          position={[0, 0.35, 11.2]}
          margin="90% 0px"
          warmup
          label="The FIZ Green Apple tube rises into a studio spotlight"
          fallback={<img className="cine__fallback" src={assets('green-apple').pack} alt="" />}
        >
          <EvolutionStage progress={tube} mobile={mobile} />
        </SceneCanvas>
        <div className="cine__vignette" aria-hidden="true" />

        {/* title: the two halves of the question sit on the diagonal */}
        <div className="evo__title">
          <ChapterMark index="02" label="A Generation of Change" kicker="Chapter One — The Evolution" />
          <h2 id="evolution-title" className="display evo__headline">
            <span className="display__line evo__h1">
              <Words text={EVOLUTION.headline[0]} />
            </span>
            <span className="display__line display__line--italic evo__h2">
              <Words text={EVOLUTION.headline[1]} />
            </span>
          </h2>
        </div>

        <Beat id="lines" className="beat--bl">
          <Lines lines={EVOLUTION.lines} className="statement" lineClass="statement__line" />
        </Beat>
        <Beat id="problem" className="beat--tr">
          <p className="prose">
            <Words text={EVOLUTION.problem} read />
          </p>
        </Beat>
        <Beat id="question" className="beat--top">
          <p className="label-sm" data-fade>
            {EVOLUTION.question}
          </p>
          <p className="quote quote--question">
            <Words text={EVOLUTION.bigQuestion} />
          </p>
        </Beat>
        <Beat id="transform" className="beat--bottom">
          <p className="prose prose--lg prose--center">
            <Words text={EVOLUTION.transformation} />
          </p>
        </Beat>
        <Beat id="meets" className="beat--split">
          <p className="prose prose--lg evo__meets">
            <Words text={EVOLUTION.meets} />
          </p>
          <p className="quote evo__begins">
            <Words text={EVOLUTION.begins} />
          </p>
        </Beat>
        <Beat id="final" className="beat--bl beat--interactive">
          <p className="quote quote--sm">
            <Words text={EVOLUTION.emphasis} />
          </p>
          <div data-fade>
            <Button onClick={() => scrollToId('benefits')}>{EVOLUTION.cta}</Button>
          </div>
        </Beat>

        <nav className="evo-line" aria-label="Evolution scenes">
          <div className="evo-line__track" aria-hidden="true">
            <i className="evo-line__fill" />
          </div>
          <ol>
            {EVOLUTION.stages.map((s, i) => (
              <li key={s} className={i === scene ? 'is-active' : i < scene ? 'is-past' : ''} aria-current={i === scene ? 'step' : undefined}>
                <span>0{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  )
}
