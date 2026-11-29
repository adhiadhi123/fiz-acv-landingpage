import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FLAVOURS } from '../../data/flavours'
import { requestRefresh } from '../../hooks/motion'

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  { question: 'What is FIZ?', answer: 'FIZ is a fruit-flavoured apple cider vinegar effervescent tablet that dissolves in water.' },
  { question: 'What makes FIZ different from traditional apple cider vinegar?', answer: 'FIZ takes apple cider vinegar from a traditional liquid to a dissolvable tablet in ten fruit flavours.' },
  { question: 'How do I prepare my FIZ drink?', answer: 'Add the tablet to water and let it dissolve. Follow the directions on your pack.' },
  { question: 'When should I take FIZ?', answer: 'Follow the directions on your pack. Timing guidance is pending product approval.' },
  { question: 'What ingredients are used in FIZ?', answer: 'FIZ combines apple cider vinegar, fruit flavours and a dissolvable effervescent formula. See your pack for the full ingredient list.' },
  { question: 'What flavours are available?', answer: <>The collection includes {FLAVOURS.map((flavour) => flavour.name).join(', ')}. <a href="#collection-grid">Explore the collection</a>.</> },
  { question: 'Is FIZ suitable for everyone?', answer: 'Suitability guidance is pending product approval.' },
  { question: 'How should I store my FIZ tablets?', answer: 'Follow the storage instructions on your pack. Full guidance is pending product approval.' },
]

export function Faq() {
  const [open, setOpen] = useState<number | null>(null)

  const items = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new ResizeObserver(() => requestRefresh())
    if (items.current) observer.observe(items.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section id="faq" className="faq" aria-labelledby="faq-title">
      <div className="container faq__layout">
        <header className="faq__heading">
          <h2 id="faq-title" className="display faq__title">Frequently Asked Questions.</h2>
          <p className="faq__intro">Everything you need to know about FIZ.</p>
        </header>
        <div ref={items} className="faq__items">
          {QUESTIONS.map(({ question, answer }, i) => (
            <div className="faq__item" key={question}>
              <h3>
                <button
                  type="button"
                  id={'faq-question-' + i}
                  aria-expanded={open === i}
                  aria-controls={'faq-answer-' + i}
                  onClick={() => setOpen((current) => current === i ? null : i)}
                >
                  {question}
                  <span className="faq__icon" aria-hidden="true" />
                </button>
              </h3>
              <div id={'faq-answer-' + i} className="faq__answer" aria-hidden={open !== i} inert={open !== i}>
                <div><p>{answer}</p></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
