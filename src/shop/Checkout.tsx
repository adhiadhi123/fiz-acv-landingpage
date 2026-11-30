import { useRef, useState, type FormEvent } from 'react'
import { ChevronRight, ShoppingBag } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { flavourById } from '../data/flavours'
import { COLLECTION_PATH, UNIT_PRICE, price, productImage, subtotal, type OrderLine } from './catalog'

const contactFields = [
  { name: 'fullName', label: 'Full name', autoComplete: 'name' },
  { name: 'email', label: 'Email address', autoComplete: 'email', type: 'email' },
  { name: 'mobile', label: 'Mobile number', autoComplete: 'tel', type: 'tel' },
] as const
const addressFields = [
  { name: 'address1', label: 'Address line 1', autoComplete: 'shipping address-line1' },
  { name: 'address2', label: 'Address line 2', autoComplete: 'shipping address-line2', optional: true },
  { name: 'city', label: 'City', autoComplete: 'shipping address-level2' },
  { name: 'state', label: 'State', autoComplete: 'shipping address-level1' },
  { name: 'pin', label: 'PIN code', autoComplete: 'shipping postal-code', inputMode: 'numeric' },
  { name: 'country', label: 'Country', autoComplete: 'shipping country-name', defaultValue: 'India', readOnly: true },
] as const
const fields = [...contactFields, ...addressFields]
type Field = typeof fields[number]['name']
type FieldErrors = Partial<Record<Field, string>>

export interface CheckoutRequest {
  customer: Record<Field, string>
  items: readonly OrderLine[]
}

// A configured backend validates stock and prices, quotes delivery and tax, and starts hosted checkout.
export type StartCheckout = (request: CheckoutRequest) => Promise<void>

export function Checkout({ lines, buyNow, startCheckout }: {
  lines: readonly OrderLine[]
  buyNow: boolean
  startCheckout?: StartCheckout
}) {
  const [errors, setErrors] = useState<FieldErrors>({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const submission = useRef(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submission.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    const customer = Object.fromEntries(fields.map(({ name }) => [name, String(data.get(name) ?? '').trim()])) as CheckoutRequest['customer']
    const next: FieldErrors = {}
    for (const field of fields) {
      if (!('optional' in field) && !customer[field.name]) next[field.name] = `Enter your ${field.label.toLowerCase()}.`
    }
    const email = form.elements.namedItem('email') as HTMLInputElement
    if (customer.email && email.validity.typeMismatch) next.email = 'Enter a valid email address.'
    const mobile = customer.mobile.replace(/[\s()-]/g, '')
    if (customer.mobile && !/^(?:\+91)?\d{10}$/.test(mobile)) next.mobile = 'Enter a 10-digit Indian mobile number.'
    if (customer.pin && !/^[1-9]\d{5}$/.test(customer.pin)) next.pin = 'Enter a valid 6-digit PIN code.'
    setErrors(next)
    setNotice('')
    const first = fields.find(({ name }) => next[name])
    if (first) {
      requestAnimationFrame(() => (form.elements.namedItem(first.name) as HTMLInputElement)?.focus())
      return
    }
    if (!startCheckout) {
      setNotice('Your details are complete. Online ordering is currently unavailable.')
      return
    }
    submission.current = true
    setBusy(true)
    try {
      await startCheckout({ customer: { ...customer, mobile }, items: lines })
    } catch {
      setNotice('Checkout could not start. Please try again.')
    } finally {
      submission.current = false
      setBusy(false)
    }
  }

  const field = (item: typeof fields[number]) => {
    const { name, label, autoComplete } = item
    const optional = 'optional' in item
    const error = errors[name]
    return (
      <div className={`checkout-field checkout-field--${name}`} key={name}>
        <label htmlFor={`checkout-${name}`}>{label}{optional && <span> (optional)</span>}</label>
        <input id={`checkout-${name}`} type={'type' in item ? item.type : 'text'} name={name}
          autoComplete={autoComplete} required={!optional} readOnly={'readOnly' in item}
          defaultValue={'defaultValue' in item ? item.defaultValue : undefined}
          inputMode={'inputMode' in item ? item.inputMode : undefined}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `checkout-${name}-error` : undefined}
          onChange={() => {
            if (notice) setNotice('')
            if (error) setErrors((current) => ({ ...current, [name]: undefined }))
          }} />
        {error && <p id={`checkout-${name}-error`} className="checkout-error">{error}</p>}
      </div>
    )
  }

  return (
    <>
      <h1 className="shop-title checkout-title">Checkout</h1>
      {!lines.length ? (
        <div className="shop-empty">
          <ShoppingBag size={32} strokeWidth={1.25} aria-hidden="true" />
          <p>Your shopping bag is empty.</p>
          <Button href={COLLECTION_PATH}>Explore the collection</Button>
        </div>
      ) : (
        <div className="checkout-layout">
          <form className="checkout-form" onSubmit={submit} noValidate>
            <fieldset>
              <legend>Contact details</legend>
              <div className="checkout-fields">{contactFields.map(field)}</div>
            </fieldset>
            <fieldset>
              <legend>Shipping address</legend>
              <div className="checkout-fields">{addressFields.map(field)}</div>
            </fieldset>
            <div className="checkout-submit">
              {!startCheckout && <p>Online ordering is currently unavailable.</p>}
              <button type="submit" className="btn btn--primary" disabled={busy}>
                <span className="btn__label">{busy ? 'Opening checkout…' : startCheckout ? 'Continue to payment' : 'Review details'}</span>
                <span className="btn__icon" aria-hidden="true"><ChevronRight size={18} /></span>
              </button>
              {notice && <p className="checkout-status" role="status">{notice}</p>}
            </div>
          </form>

          <aside className="checkout-summary" aria-labelledby="order-title">
            <h2 id="order-title">Order summary</h2>
            <p className="shop-label">{buyNow ? 'Buy now' : 'Shopping bag'}</p>
            <ul className="shop-lines">
              {lines.map(({ id, quantity }) => {
                const flavour = flavourById(id)
                return (
                  <li key={id} className="shop-line">
                    <div className="shop-line__image"><img src={productImage(id)} alt="" width="376" height="952" /></div>
                    <div className="shop-line__info">
                      <h3>FIZ™ {flavour.name}</h3>
                      <p>{price(UNIT_PRICE)} per tube</p>
                      <p>Quantity {quantity}</p>
                    </div>
                    <strong className="shop-line__amount">{price(quantity * UNIT_PRICE)}</strong>
                  </li>
                )
              })}
            </ul>
            <div className="shop-total"><span>Items subtotal</span><strong>{price(subtotal(lines))}</strong></div>
            <p className="checkout-summary__note">Before delivery and any applicable taxes.</p>
          </aside>
        </div>
      )}
    </>
  )
}
