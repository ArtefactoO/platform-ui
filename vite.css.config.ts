import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

const isCore = basename(process.cwd()) === 'core'
const isUi = basename(process.cwd()) === 'ui'
const entry = isCore ? 'fonts' : 'styles'
const coreRequire = createRequire(resolve('../core/package.json'))

function fontAssets(): Plugin {
  return {
    name: 'font-assets',
    enforce: 'post',
    generateBundle(_options, bundle) {
      // Vite may collect the fallback URLs before PostCSS drops them.
      for (const [fileName, entry] of Object.entries(bundle)) {
        if (entry.type === 'asset' && fileName.endsWith('.woff')) delete bundle[fileName]
      }
      for (const family of ['mono', 'sans']) {
        const packagePath = dirname(coreRequire.resolve(`@fontsource/ibm-plex-${family}/package.json`))
        this.emitFile({
          type: 'asset',
          fileName: `ibm-plex-${family}-license.txt`,
          source: readFileSync(resolve(packagePath, 'LICENSE')),
        })
      }
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [fontAssets(), ...(isUi ? [tailwindcss()] : [])],
  css: {
    postcss: {
      plugins: [{
        postcssPlugin: 'woff2-only',
        Declaration: {
          src(declaration) {
            if (declaration.parent?.type !== 'atrule' || declaration.parent.name !== 'font-face') return
            const sources = declaration.value.split(',')
            const modern = sources.filter((source) => /format\(['"]woff2['"]\)/.test(source))
            if (modern.length) declaration.value = modern.join(',').trim()
          },
        },
      }],
    },
  },
  build: {
    emptyOutDir: false,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: { [entry]: resolve(`src/${entry}.css`) },
      output: {
        assetFileNames: ({ names }) => names.some((name) => name.endsWith('.css'))
          ? '[name][extname]'
          : 'fonts/[name]-[hash][extname]',
      },
    },
  },
})
