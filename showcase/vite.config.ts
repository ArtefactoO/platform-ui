import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const port = Number(process.env.PORT ?? 4199)
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [tailwindcss()],
  server: { host: '127.0.0.1', port, strictPort: true },
  build: { outDir: process.env.SHOWCASE_DIST ?? 'dist', emptyOutDir: true },
  preview: { host: '127.0.0.1', port, strictPort: true },
})
