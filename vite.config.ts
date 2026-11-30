import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import { FLAVOURS } from './src/data/flavours.ts'
import { productPath, CHECKOUT_PATH } from './src/shop/catalog.ts'
import { galleryImage } from './src/shop/galleryAssets.ts'

function shoppingPages(): Plugin {
  const paths = [...FLAVOURS.map(({ id }) => productPath(id)), CHECKOUT_PATH]
  const rewrite = (server: ViteDevServer | PreviewServer, built: boolean) => {
    server.middlewares.use((request, _response, next) => {
      const httpRequest: typeof request & { url?: string } = request
      const url = httpRequest.url ?? ''
      const [path] = url.split('?')
      const pathname = path.replace(/\/$/, '')
      if (pathname === CHECKOUT_PATH || pathname.startsWith('/product/')) {
        const page = built && paths.includes(pathname) ? `${pathname}/index.html` : '/shop.html'
        httpRequest.url = page + url.slice(path.length)
      }
      next()
    })
  }
  return {
    name: 'fiz-shopping-pages',
    configureServer: (server) => rewrite(server, false),
    configurePreviewServer: (server) => rewrite(server, true),
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const page = bundle['shop.html']
        if (page?.type !== 'asset') this.error('The shopping HTML entry was not built.')
        const html = String(page.source)
        for (const path of paths) {
          const flavour = FLAVOURS.find(({ id }) => productPath(id) === path)
          const source = flavour
            ? html.replace('</head>', `  <link rel="preload" as="image" href="${galleryImage(flavour.id)}" fetchpriority="high" data-shop-preload />\n  </head>`)
            : html
          this.emitFile({ type: 'asset', fileName: `${path.slice(1)}/index.html`, source })
        }
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), shoppingPages()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1800,
    rolldownOptions: { input: ['index.html', 'shop.html'] },
  },
})
