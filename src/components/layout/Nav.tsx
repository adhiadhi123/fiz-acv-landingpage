import { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { SECTIONS, BRAND, type SectionId } from '../../data/content'
import { ScrollTrigger, scrollToId } from '../../hooks/motion'
import { useIsMobile } from '../../hooks/useEnvironment'
import { Wordmark } from '../ui/Wordmark'
import { BagButton } from '../../shop/Bag'

export function Nav() {
  const links = useRef<HTMLElement>(null)
  const indicator = useRef<HTMLSpanElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<SectionId>('beginning')
  const [open, setOpen] = useState(false)
  const [pastHero, setPastHero] = useState(false)
  const [footerVisible, setFooterVisible] = useState(false)
  const mobile = useIsMobile()
  const visible = mobile || pastHero

  useEffect(() => {
    const triggers = SECTIONS.map(({ id }) => {
      const updateActive = (trigger: ScrollTrigger) => {
        if (trigger.isActive) setActive(id)
      }
      return ScrollTrigger.create({
        trigger: '#' + id,
        start: 'top 55%',
        // Keep FAQ active through the footer's last scroll pixel.
        end: id === 'faq' ? () => ScrollTrigger.maxScroll(window) + 1 : 'bottom 55%',
        onToggle: updateActive,
        onRefresh: updateActive,
      })
    })
    const updateVisibility = (trigger: ScrollTrigger) => setPastHero(trigger.scroll() >= trigger.start)
    const boundary = ScrollTrigger.create({
      trigger: '#evolution',
      start: 'top top',
      end: 'max',
      onToggle: updateVisibility,
      onRefresh: updateVisibility,
    })
    updateVisibility(boundary)

    // The fixed chapter label should never cover the footer links or legal text.
    const footer = document.querySelector('.fiz-footer')
    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting))
    if (footer) observer.observe(footer)
    return () => {
      triggers.forEach((trigger) => trigger.kill())
      boundary.kill()
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const bar = indicator.current
    const nav = links.current
    if (!bar || !nav) return
    const link = nav.querySelector<HTMLElement>('.is-active')
    const update = () => {
      bar.style.width = (link?.offsetWidth ?? 0) + 'px'
      bar.style.transform = 'translateX(' + (link?.offsetLeft ?? 0) + 'px)'
      bar.style.opacity = link ? '1' : '0'
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(nav)
    return () => observer.disconnect()
  }, [active])

  useEffect(() => {
    if (!visible) setOpen(false)
  }, [visible])

  useEffect(() => {
    if (!open) return
    const desktop = matchMedia('(min-width: 1181px)')
    const close = () => { setOpen(false); toggle.current?.focus() }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    menu.current?.querySelector('a')?.focus()
    window.addEventListener('keydown', onKey)
    desktop.addEventListener('change', close)
    return () => {
      window.removeEventListener('keydown', onKey)
      desktop.removeEventListener('change', close)
    }
  }, [open])

  const current = SECTIONS.find((section) => section.id === active)!
  const skip = () => {
    const main = document.getElementById('main')
    main?.focus({ preventScroll: true })
    scrollToId('evolution')
  }

  return (
    <>
      <a className="skip-link" href="#evolution" onClick={(event) => { event.preventDefault(); skip() }}>Skip to content</a>
      <header className={'nav' + (visible ? ' is-visible' : '')} inert={!visible}>
        <div className="nav__inner">
          <a className="nav__brand" href="#beginning" aria-label="FIZ — back to top" onClick={() => setOpen(false)}>
            <Wordmark className="nav__mark" />
          </a>
          <nav ref={links} className="nav__links" aria-label="Chapters">
            {SECTIONS.slice(1).map(({ id, nav }) => (
              <a key={id} href={'#' + id} className={active === id ? 'is-active' : undefined} aria-current={active === id ? 'location' : undefined}>
                {nav}
              </a>
            ))}
            <span ref={indicator} className="nav__indicator" aria-hidden="true" />
          </nav>
          <a className="nav__cta" href="#flavour-stage" onClick={() => setOpen(false)}>Find Your FIZ</a>
          <BagButton beforeOpen={() => setOpen(false)} />
          <button
            ref={toggle}
            type="button"
            className="nav__menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </header>

      <div ref={menu} id="mobile-menu" className={'menu' + (open ? ' is-open' : '')} inert={!open} data-lenis-prevent>
        <nav aria-label="Mobile chapters">
          {SECTIONS.map(({ id, index, label }) => (
            <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined} onClick={() => {
              setOpen(false)
              toggle.current?.focus({ preventScroll: true })
            }}>
              <span>{index}</span>{label}
            </a>
          ))}
        </nav>
        <p>{BRAND.tagline}</p>
      </div>

      <div className={'chapter' + (pastHero && !footerVisible ? ' is-visible' : '')} aria-hidden="true">
        <span className="chapter__tag">{BRAND.tagline}</span>
        <span className="chapter__index" key={current.id}>
          <b>{current.index}</b> / {String(SECTIONS.length).padStart(2, '0')} — {current.label}
        </span>
      </div>
    </>
  )
}
