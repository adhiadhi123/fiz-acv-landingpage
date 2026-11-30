import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Wordmark } from '../components/ui/Wordmark'
import { Button } from '../components/ui/Button'
import { BagButton, BagDrawer } from './Bag'
import { useCart } from './cart'
import { CHECKOUT_PATH, COLLECTION_PATH, findFlavour, readBuyNow } from './catalog'
import { Checkout } from './Checkout'
import { ProductPage } from './ProductPage'
import { galleryImage } from './galleryAssets'

const getRoute = () => ({
  path: window.location.pathname.replace(/\/+$/, ''),
  search: window.location.search,
})

export function Store() {
  const [route, setRoute] = useState(getRoute)
  const cart = useCart()
  const main = useRef<HTMLElement>(null)
  const previousRoute = useRef(route)
  const product = /^\/product\/([^/]+)$/.exec(route.path)
  const flavour = product ? findFlavour(product[1]) : undefined
  const checkout = route.path === CHECKOUT_PATH
  const direct = checkout ? readBuyNow(route.search) : null
  const params = new URLSearchParams(route.search)
  const invalidBuyNow = checkout && !direct && (params.has('flavour') || params.has('quantity'))

  useEffect(() => {
    const onBack = () => setRoute(getRoute())
    window.addEventListener('popstate', onBack)
    return () => window.removeEventListener('popstate', onBack)
  }, [])

  useLayoutEffect(() => {
    const title = flavour ? `FIZ™ ${flavour.name} | Apple Cider Vinegar Tablets` : checkout ? 'Checkout | FIZ™' : 'Page not found | FIZ™'
    document.title = title
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (previousRoute.current !== route) main.current?.focus({ preventScroll: true })
    previousRoute.current = route
  }, [route, flavour, checkout])

  const navigate = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]')
    if (!link || link.target === '_blank' || link.origin !== window.location.origin) return
    if (!/^\/product\/[^/]+\/?$/.test(link.pathname) && link.pathname !== CHECKOUT_PATH) return

    event.preventDefault()
    if (cart.open) cart.close()
    if (link.href === window.location.href) return
    const nextProduct = findFlavour(link.pathname.split('/')[2] ?? null)
    if (nextProduct) preloadProduct(nextProduct.id)
    history.pushState(null, '', link.href)
    setRoute(getRoute())
  }

  return (
    <div className="store" onClick={navigate}>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="nav is-visible shop-nav">
        <div className="nav__inner">
          <a className="nav__brand" href="/" aria-label="FIZ home"><Wordmark className="nav__mark" /></a>
          <a className="shop-nav__collection" href={COLLECTION_PATH}>Collection</a>
          <BagButton />
        </div>
      </header>
      <main ref={main} id="main" tabIndex={-1} className="shop-page">
        <a className="shop-back" href={COLLECTION_PATH}><ArrowLeft size={16} aria-hidden="true" /> Explore the collection</a>
        {flavour && <ProductPage key={flavour.id} flavour={flavour} />}
        {checkout && !invalidBuyNow && <Checkout key={route.search} lines={direct ? [direct] : cart.lines} buyNow={!!direct} />}
        {invalidBuyNow && (
          <div className="shop-empty">
            <h1 className="shop-title">Checkout</h1>
            <p>This Buy Now link is invalid.</p>
            <Button href={COLLECTION_PATH}>Explore the collection</Button>
          </div>
        )}
        {!flavour && !checkout && (
          <div className="shop-empty">
            <h1 className="shop-title">Page not found</h1>
            <Button href={COLLECTION_PATH}>Explore the collection</Button>
          </div>
        )}
      </main>
      <BagDrawer />
    </div>
  )
}

export function preloadProduct(id: Parameters<typeof galleryImage>[0]) {
  const src = galleryImage(id)
  let preload = document.querySelector<HTMLLinkElement>('link[data-shop-preload]')
  if (!preload) {
    preload = document.createElement('link')
    preload.rel = 'preload'
    preload.as = 'image'
    preload.fetchPriority = 'high'
    preload.dataset.shopPreload = ''
  }
  preload.href = src
  if (!preload.isConnected) document.head.append(preload)
}
