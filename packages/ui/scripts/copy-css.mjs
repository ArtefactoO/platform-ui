import { copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

await copyFile(fileURLToPath(import.meta.resolve('@artefactoo/platform-ui-core/tokens.css')), 'dist/tokens.css')
await copyFile('src/tailwind-theme.css', 'dist/tailwind-theme.css')
