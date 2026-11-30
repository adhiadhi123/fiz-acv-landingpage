import { createRoot } from 'react-dom/client'
import './styles/global.css'
import './styles/chapters.css'
import './styles/luxury.css'
import './styles/sections-v2.css'
// one centralised type system for the whole site (self-hosted fonts in /public/fonts)
import './styles/type.css'
// the hero (01) layout and the site-wide button / primary CTA tokens
import './styles/hero.css'
import './styles/buttons.css'
import './styles/shop.css'
import App from './App'
import { BagDrawer } from './shop/Bag'
import { CartProvider } from './shop/cart'

createRoot(document.getElementById('root')!).render(
  <CartProvider>
    <App />
    <BagDrawer onLanding />
  </CartProvider>,
)
