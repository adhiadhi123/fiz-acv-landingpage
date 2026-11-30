import { useLayoutEffect, useRef } from 'react'
import { Minus, Plus, ShoppingBag, X } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { flavourById } from '../data/flavours'
import {
  CHECKOUT_PATH, COLLECTION_PATH, MAX_QUANTITY, UNIT_PRICE, price, productImage, subtotal,
} from './catalog'
import { useCart } from './cart'

export function BagButton({ beforeOpen }: { beforeOpen?: () => void }) {
  const cart = useCart()
  return (
    <button type="button" className="bag-button" aria-haspopup="dialog" aria-controls="shopping-bag"
      aria-label={`Shopping bag, ${cart.count} ${cart.count === 1 ? 'item' : 'items'}`}
      onClick={() => { beforeOpen?.(); cart.show() }}>
      <ShoppingBag size={17} strokeWidth={1.65} aria-hidden="true" />
      <span aria-hidden="true">{cart.count}</span>
    </button>
  )
}

export function Quantity({ quantity, onChange, label = 'Quantity' }: {
  quantity: number
  onChange: (quantity: number) => void
  label?: string
}) {
  return (
    <div className="shop-quantity" role="group" aria-label={label}>
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} disabled={quantity <= 1}
        onClick={() => onChange(quantity - 1)}><Minus size={16} aria-hidden="true" /></button>
      <output aria-label={label}>{quantity}</output>
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} disabled={quantity >= MAX_QUANTITY}
        onClick={() => onChange(quantity + 1)}><Plus size={16} aria-hidden="true" /></button>
    </div>
  )
}

export function BagDrawer({ onLanding = false }: { onLanding?: boolean }) {
  const cart = useCart()
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const node = dialog.current
    if (!node) return
    if (cart.open && !node.open) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      node.showModal()
      closeButton.current?.focus()
    }
    if (!cart.open && node.open) {
      node.close()
      returnFocus.current?.focus({ preventScroll: true })
      returnFocus.current = null
    }
  }, [cart.open])

  return (
    <dialog id="shopping-bag" ref={dialog} className="shop-dialog bag-drawer" aria-labelledby="bag-title"
      data-lenis-prevent onCancel={(event) => { event.preventDefault(); cart.close() }}
      onClick={(event) => { if (event.target === event.currentTarget) cart.close() }}>
      <div className="bag-drawer__panel">
        <header className="bag-drawer__head">
          <h2 id="bag-title">Shopping bag <span>({cart.count})</span></h2>
          <button ref={closeButton} type="button" className="shop-icon" aria-label="Close shopping bag"
            onClick={cart.close}><X size={21} aria-hidden="true" /></button>
        </header>
        <div className="bag-drawer__items" data-lenis-prevent>
          {cart.notice && <p className="bag-drawer__notice" role="status">{cart.notice}</p>}
          {cart.lines.length === 0 ? (
            <div className="bag-drawer__empty">
              <ShoppingBag size={32} strokeWidth={1.25} aria-hidden="true" />
              <p>Your shopping bag is empty.</p>
            </div>
          ) : (
            <ul className="shop-lines">
              {cart.lines.map(({ id, quantity }) => {
                const flavour = flavourById(id)
                return (
                  <li key={id} className="shop-line">
                    <div className="shop-line__image"><img src={productImage(id)} alt="" width="376" height="952" /></div>
                    <div className="shop-line__info">
                      <h3>FIZ™ {flavour.name}</h3>
                      <p>{price(UNIT_PRICE)} per tube</p>
                      <div className="shop-line__actions">
                        <Quantity quantity={quantity} label={`Quantity for ${flavour.name}`}
                          onChange={(value) => cart.setQuantity(id, value)} />
                        <button type="button" className="shop-text-button" aria-label={`Remove ${flavour.name}`}
                          onClick={() => { closeButton.current?.focus(); cart.remove(id) }}>Remove</button>
                      </div>
                    </div>
                    <strong className="shop-line__amount">{price(quantity * UNIT_PRICE)}</strong>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <footer className="bag-drawer__foot">
          {cart.lines.length > 0 && (
            <>
              <div className="shop-total"><span>Subtotal</span><strong>{price(subtotal(cart.lines))}</strong></div>
              <Button href={CHECKOUT_PATH}>Checkout</Button>
            </>
          )}
          {onLanding ? (
            <Button variant="ghost" icon="none" href="#collection-grid" onClick={cart.close}>Continue shopping</Button>
          ) : (
            <Button variant="ghost" icon="none" href={COLLECTION_PATH} onClick={cart.close}>Continue shopping</Button>
          )}
        </footer>
      </div>
    </dialog>
  )
}
