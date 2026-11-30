import { useRef, type PointerEvent } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { COLLECTION } from '../../data/content'
import { price, productPath, UNIT_PRICE } from '../../shop/catalog'
import { FLAVOURS, PACKSHOT_SIZE, assets, type FlavourId } from '../../data/flavours'
import { gsap, useGSAP, scrollToId } from '../../hooks/motion'
import { Headline, Eyebrow, Reveal } from '../animation/Reveal'
import { Button } from '../ui/Button'

interface Props {
  onSelect: (id: FlavourId) => void
  reduced: boolean
}

export function Collection({ onSelect, reduced }: Props) {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      if (reduced) return
      gsap.from('.card', {
        autoAlpha: 0, y: 70, duration: 1.3, ease: 'expo.out', stagger: { each: 0.07, grid: 'auto', from: 'start' },
        clearProps: 'transform,opacity,visibility',
        scrollTrigger: { trigger: '.collection__grid', start: 'top 85%', once: true },
      })
    },
    { scope: root, dependencies: [reduced] },
  )

  const tilt = (e: PointerEvent<HTMLElement>) => {
    if (reduced || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    e.currentTarget.style.setProperty('--rx', `${(-y * 7).toFixed(2)}deg`)
    e.currentTarget.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`)
    e.currentTarget.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
    e.currentTarget.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`)
  }
  const reset = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg')
    e.currentTarget.style.setProperty('--ry', '0deg')
  }

  return (
    <section ref={root} id="collection" className="collection" aria-labelledby="collection-title">
      <div className="container collection__head">
        <div>
          <Reveal>
            <Eyebrow index={COLLECTION.eyebrow} kicker={COLLECTION.kicker} />
          </Reveal>
          <Headline lines={COLLECTION.headline} className="section-title" />
        </div>
        <Reveal className="collection__intro">
          {COLLECTION.intro.map((p) => <p key={p}>{p}</p>)}
          <p className="emphasis">{COLLECTION.emphasis}</p>
          <div className="collection__ctas">
            <Button onClick={() => scrollToId('collection-grid', { offset: -90 })}>{COLLECTION.cta}</Button>
            <Button variant="ghost" icon="down" onClick={() => scrollToId('collection-grid', { offset: -90 })}>{COLLECTION.secondaryCta}</Button>
          </div>
        </Reveal>
      </div>

      <ul id="collection-grid" className="container collection__grid">
        {FLAVOURS.map((f) => {
          const a = assets(f.id)
          return (
            <li key={f.id}>
              <article
                className="card"
                style={{ ['--c' as string]: f.accent }}
                onPointerMove={tilt}
                onPointerLeave={reset}
              >
                <button type="button" className="card__browse" onClick={() => onSelect(f.id)}
                  aria-label={`FIZ ${f.name}, ${f.note}. Explore ingredients`} />
                <span className="card__media">
                  <img src={a.pack} {...PACKSHOT_SIZE} alt={`FIZ ${f.name} Apple Cider Vinegar Tablets tube`} loading="lazy" decoding="async" />
                </span>
                <span className="card__glare" aria-hidden="true" />
                <span className="card__body">
                  <span className="card__name">FIZ<sup>™</sup> {f.name}</span>
                  <span className="card__note">{f.note}</span>
                  <span className="card__type">Apple Cider Vinegar Effervescent Tablets</span>
                  <span className="card__shopping">
                    <span className="card__price">{price(UNIT_PRICE)} <small>per tube</small></span>
                    <a className="card__shop" href={productPath(f.id)} aria-label={`Shop Now for FIZ ${f.name}`}>{COLLECTION.cta}</a>
                  </span>
                </span>
                <span className="card__go" aria-hidden="true"><ArrowUpRight size={18} /></span>
              </article>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
