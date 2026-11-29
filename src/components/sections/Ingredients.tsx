import { useRef, useState, type CSSProperties } from 'react'
import { STORY } from '../../data/content'
import { FLAVOURS, flavourById, type FlavourId } from '../../data/flavours'
import { useIsMobile, useNearViewport } from '../../hooks/useEnvironment'
import { gsap, useGSAP } from '../../hooks/motion'
import { ingredientPlate, type IngredientPhoto } from './ingredientMedia'

const stations = [
  { id: 'story-acv', label: 'Vinegar', stop: 0.12 },
  { id: 'story-fruit', label: 'Fruit Flavours', stop: 0.49 },
  { id: 'story-formula', label: 'Formula', stop: 0.84 },
]

type Shot = { photo: IngredientPhoto; detail?: IngredientPhoto }

function IngredientPhotos({ shot, mobile, load, lazy }: {
  shot: Shot
  mobile: boolean
  load: boolean
  lazy?: boolean
}) {
  const img = (photo: IngredientPhoto) => (
    <img src={load ? ingredientPlate(photo, mobile) : undefined} alt="" decoding="async" loading={lazy ? 'lazy' : undefined} />
  )
  return (
    <div className={'inside__media inside__media--' + shot.photo} aria-hidden="true">
      <div className="inside__primary">{img(shot.photo)}</div>
      {shot.detail && <div className="inside__detail">{img(shot.detail)}</div>}
    </div>
  )
}

interface IngredientsProps {
  flavour: FlavourId
  onFlavour: (id: FlavourId) => void
  reduced: boolean
}

export function Ingredients({ flavour, onFlavour, reduced }: IngredientsProps) {
  const track = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const { near } = useNearViewport(track, '90% 0px')
  const mobile = useIsMobile()
  const product = flavourById(flavour)
  const shots: Shot[] = [
    { photo: 'acv', detail: 'vinegar' },
    { photo: flavour },
    { photo: 'formula', detail: 'tablet' },
  ]

  useGSAP(() => {
    if (reduced || !track.current) return
    const q = gsap.utils.selector(track)
    const plates = q('.inside__plate')
    const beats = q('.inside__beat')
    const cuts = [0, 0.33, 0.665, 1]
    let current = 0
    setActive(current)
    gsap.set(beats.slice(1), { autoAlpha: 0 })
    gsap.set(plates.slice(1), { opacity: 0 })

    const film = gsap.timeline({
      scrollTrigger: {
        trigger: track.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: ({ progress }) => {
          const next = progress >= cuts[2] ? 2 : progress >= cuts[1] ? 1 : 0
          if (next !== current) {
            current = next
            setActive(next)
          }
        },
      },
    })
    film.fromTo(q('.inside__progress'), { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, 0)

    plates.forEach((plate, i) => {
      const start = Math.max(0, cuts[i] - 0.055)
      const duration = Math.min(1, cuts[i + 1] + 0.07) - start
      film.fromTo(plate.querySelector('.inside__primary img'), { scale: 1.04, xPercent: 1.5 }, {
        scale: 1.16, xPercent: -1.5, duration, ease: 'none',
      }, start)
      const detail = plate.querySelector('.inside__detail')
      if (detail) film.fromTo(detail, { yPercent: 7 }, { yPercent: -7, duration, ease: 'none' }, start)
    })

    for (const [i, cut] of cuts.slice(1, -1).entries()) {
      film.to(plates[i], { opacity: 0, duration: 0.13, ease: 'power1.inOut' }, cut - 0.055)
        .fromTo(plates[i + 1], { opacity: 0, clipPath: 'inset(0 0 0 22%)' }, {
          opacity: 1, clipPath: 'inset(0 0 0 0%)', duration: 0.13, ease: 'power2.out',
        }, cut - 0.055)
        .to(beats[i], { autoAlpha: 0, y: -10, duration: 0.055, ease: 'power1.in' }, cut - 0.055)
        .fromTo(beats[i + 1], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out' }, cut)
    }
  }, { scope: track, dependencies: [reduced], revertOnUpdate: true })

  return (
    <section id="story" className={'inside' + (reduced ? ' inside--static' : '')} aria-labelledby="story-title" tabIndex={-1}>
      <header className="inside__opening container">
        <h2 className="display inside__title" id="story-title">Inside the FIZ</h2>
        <div>
          <p className="inside__statement">{STORY.headline.join(' ')}</p>
          {STORY.intro.map((line) => <p className="prose" key={line}>{line}</p>)}
        </div>
      </header>

      <div className="inside__track" ref={track}>
        {!reduced && stations.map(({ id, stop }) => (
          <span className="inside__anchor" id={id} key={id} style={{ '--stop': stop } as CSSProperties} aria-hidden="true" />
        ))}
        <div className="inside__stage">
          <div className="inside__console container">
            {!reduced && (
              <div className="inside__visual">
                {shots.map((shot, i) => (
                  <div className="inside__plate" key={stations[i].id}>
                    <IngredientPhotos shot={shot} mobile={mobile} load={near} />
                  </div>
                ))}
              </div>
            )}
            <div className="inside__beats">
              {STORY.items.map((item, i) => (
                <article
                  key={item.name} className="inside__beat" id={reduced ? stations[i].id : undefined}
                  inert={!reduced && i !== active}
                >
                  {reduced && <IngredientPhotos shot={shots[i]} mobile={mobile} load lazy />}
                  <div className="inside__copy">
                    <h3 className="display">{item.name}</h3>
                    <p className="inside__lead">{item.lead}</p>
                    <p className="prose">{item.text}</p>
                    {i === 1 && (
                      <div className="inside__flavour">
                        <label className="inside__picker">
                          <span className="sr-only">Choose a flavour</span>
                          <select value={flavour} onChange={(event) => onFlavour(event.currentTarget.value as FlavourId)}>
                            {FLAVOURS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                          </select>
                        </label>
                        <p className="prose">{product.description}</p>
                        <p className="inside__note">Fruit imagery illustrates flavour inspiration.</p>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {!reduced && (
              <nav className="inside__index" aria-label="Ingredient scenes">
                <span className="inside__progress" aria-hidden="true" />
                {stations.map(({ id, label }, i) => (
                  <a key={id} href={'#' + id} aria-current={i === active ? 'step' : undefined}>{label}</a>
                ))}
              </nav>
            )}
          </div>
        </div>
      </div>

      <div className="inside__close container">
        <div>
          <p className="inside__summary">{STORY.outro}</p>
          <p className="prose">{STORY.emphasis}</p>
        </div>
        <p className="inside__credit">
          Vinegar photo by <a href="https://commons.wikimedia.org/wiki/File:Apple_Cider_Vinegar_(4108653248).jpg">Veganbaking.net</a>,
          {' '}<a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a> (cropped).
        </p>
      </div>
    </section>
  )
}
