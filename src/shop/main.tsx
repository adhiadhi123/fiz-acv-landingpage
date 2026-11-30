import { createRoot } from 'react-dom/client'
import '../styles/global.css'
import '../styles/type.css'
import '../styles/buttons.css'
import '../styles/shop.css'
import { findFlavour } from './catalog'
import { CartProvider } from './cart'
import { preloadProduct, Store } from './Store'

const id = /^\/product\/([^/]+)\/?$/.exec(window.location.pathname)?.[1]
const flavour = findFlavour(id ?? null)
if (flavour) preloadProduct(flavour.id)

createRoot(document.getElementById('root')!).render(
  <CartProvider>
    <Store />
  </CartProvider>,
)
