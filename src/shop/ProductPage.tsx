import { ChevronDown } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { FLAVOURS, type Flavour } from '../data/flavours'
import { Button } from '../components/ui/Button'
import { Quantity } from './Bag'
import { useCart } from './cart'
import {
  buyNowPath, INGREDIENTS_OVERVIEW, PREPARATION, price, productPath, PRODUCT_TYPE, STORAGE, UNIT_PRICE,
} from './catalog'
import { Gallery } from './Gallery'

export function ProductPage({ flavour }: { flavour: Flavour }) {
  const [quantity, setQuantity] = useState(1)
  const cart = useCart()
  const sections = [
    { label: 'Product Description', text: flavour.description },
    { label: 'Ingredients', text: INGREDIENTS_OVERVIEW },
    { label: 'Product Highlights', text: `${flavour.note}. A fruit-flavoured apple cider vinegar tablet that dissolves in water.` },
    { label: 'How to Use', text: PREPARATION },
    { label: 'Storage Instructions', text: STORAGE },
  ]

  return (
    <div className="product-layout">
      <header className="product-heading">
        <p className="shop-label">{PRODUCT_TYPE}</p>
        <h1 id="product-title" className="shop-title">FIZ™ {flavour.name}</h1>
        <p className="product-description">{flavour.description}</p>
        <p className="product-price">{price(UNIT_PRICE)} <span>per tube</span></p>
      </header>
      <Gallery flavour={flavour} />
      <section className="product-purchase" aria-label="Purchase options">

        <nav className="product-flavours" aria-label="Choose a flavour">
          <p className="shop-label">Flavour <strong>{flavour.name}</strong></p>
          <ul>
            {FLAVOURS.map((item) => (
              <li key={item.id}>
                <a href={productPath(item.id)} aria-current={item.id === flavour.id ? 'page' : undefined}
                  style={{ '--flavour-dot': item.accent } as CSSProperties}>
                  <span aria-hidden="true" />{item.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="product-order">
          <div>
            <p className="shop-label">Quantity</p>
            <Quantity quantity={quantity} onChange={setQuantity} />
          </div>
          <div className="product-subtotal">
            <p className="shop-label">Subtotal</p>
            <output aria-label="Subtotal">{price(quantity * UNIT_PRICE)}</output>
          </div>
        </div>
        <div className="product-actions">
          <Button onClick={() => cart.add(flavour.id, quantity)}>Add to Cart</Button>
          <Button href={buyNowPath({ id: flavour.id, quantity })} variant="ghost">Buy Now</Button>
        </div>

        <div className="product-information">
          {sections.map(({ label, text }) => (
            <details key={label}>
              <summary>{label}<ChevronDown size={16} aria-hidden="true" /></summary>
              <p>{text}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  )
}
