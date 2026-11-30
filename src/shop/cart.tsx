import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { findFlavour, isQuantity, MAX_QUANTITY, type OrderLine } from './catalog'
import type { FlavourId } from '../data/flavours'

const STORAGE_KEY = 'fiz.shopping-bag.v1'

function readLines(): OrderLine[] | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(stored)) return []
    const lines = new Map<FlavourId, number>()
    for (const line of stored) {
      const flavour = findFlavour(line?.id)
      if (flavour && isQuantity(line?.quantity)) {
        lines.set(flavour.id, Math.min((lines.get(flavour.id) ?? 0) + line.quantity, MAX_QUANTITY))
      }
    }
    return Array.from(lines, ([id, quantity]) => ({ id, quantity }))
  } catch {
    return null
  }
}

interface Cart {
  lines: readonly OrderLine[]
  count: number
  open: boolean
  notice: string
  show: () => void
  close: () => void
  add: (id: FlavourId, quantity: number) => void
  setQuantity: (id: FlavourId, quantity: number) => void
  remove: (id: FlavourId) => void
}

const CartContext = createContext<Cart | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState(() => readLines() ?? [])
  const latest = useRef(lines)
  const persistenceFailed = useRef(false)
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const sync = () => {
      if (persistenceFailed.current) return
      const next = readLines()
      if (next) {
        latest.current = next
        setLines(next)
      }
    }
    const syncStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) sync()
    }
    const syncPage = (event: PageTransitionEvent) => {
      if (event.persisted) sync()
    }
    window.addEventListener('storage', syncStorage)
    window.addEventListener('pageshow', syncPage)
    return () => {
      window.removeEventListener('storage', syncStorage)
      window.removeEventListener('pageshow', syncPage)
    }
  }, [])

  const change = (update: (current: OrderLine[]) => OrderLine[]) => {
    const stored = persistenceFailed.current ? null : readLines()
    const next = update(stored ?? latest.current)
    latest.current = next
    setLines(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      persistenceFailed.current = true
      // Keep the current page's bag usable when browser storage is unavailable.
    }
  }

  const value: Cart = {
    lines,
    count: lines.reduce((total, line) => total + line.quantity, 0),
    open,
    notice,
    show: () => { setNotice(''); setOpen(true) },
    close: () => setOpen(false),
    add: (id, quantity) => {
      if (!isQuantity(quantity)) return
      let added = 0
      change((current) => {
        const line = current.find((item) => item.id === id)
        const nextQuantity = Math.min((line?.quantity ?? 0) + quantity, MAX_QUANTITY)
        added = nextQuantity - (line?.quantity ?? 0)
        return line
          ? current.map((item) => item.id === id ? { id, quantity: nextQuantity } : item)
          : [...current, { id, quantity }]
      })
      const name = findFlavour(id)!.name
      setNotice(added ? `Added ${added} × FIZ ${name}` : `Maximum quantity reached for FIZ ${name}.`)
      setOpen(true)
    },
    setQuantity: (id, quantity) => {
      if (isQuantity(quantity)) change((current) => current.map((line) => line.id === id ? { id, quantity } : line))
    },
    remove: (id) => {
      change((current) => current.filter((line) => line.id !== id))
      setNotice('')
    },
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const cart = useContext(CartContext)
  if (!cart) throw new Error('A shopping bag provider is required')
  return cart
}
