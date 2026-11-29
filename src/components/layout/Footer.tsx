import { BRAND, SECTIONS } from '../../data/content'
import { Wordmark } from '../ui/Wordmark'

export function Footer() {
  return (
    <footer className="fiz-footer">
      <div className="container">
        <div className="fiz-footer__main">
          <div>
            <a href="#beginning" aria-label="FIZ home"><Wordmark className="fiz-footer__mark" /></a>
            <p>{BRAND.tagline}</p>
          </div>
          <nav aria-label="Footer navigation">
            <ul>
              {SECTIONS.slice(1).map(({ id, nav }) => (
                <li key={id}><a href={'#' + id}>{nav}</a></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Product collection links">
            <ul>
              <li><a href="#flavour-stage">Find Your FIZ</a></li>
              <li><a href="#collection-grid">Explore the Collection</a></li>
            </ul>
          </nav>
        </div>
        <div className="fiz-footer__legal">
          <span>FIZ™ Apple Cider Vinegar Effervescent Tablets</span>
          <span>© {new Date().getFullYear()} FIZ</span>
        </div>
      </div>
    </footer>
  )
}
