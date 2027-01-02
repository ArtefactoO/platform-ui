import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const SKIP_FILES = new Set(['scripts/check-public-hygiene.mjs'])
const BINARY_EXTS = new Set(['.woff2', '.woff', '.png', '.jpg', '.jpeg', '.ico', '.gif', '.tgz', '.pdf'])

const RULES = [
  { name: 'private-secret-reference', regex: /\bop:\/\/[^\s"'`]+/g },
  { name: 'private-key-header', regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g },
  { name: 'non-public-npm-registry', regex: /registry=https?:\/\/(?!registry\.npmjs\.org\b)[^\s"'`]+/gi },
  { name: 'internal-tld', regex: /https?:\/\/(?!(?:[a-z0-9-]+\.)?example\.internal\b)[a-z0-9.-]+\.(?:internal|corp|local|lan)\b/gi },
  { name: 'private-nexus-url', regex: /https?:\/\/nexus\.[a-z0-9.-]+/gi },
  { name: 'private-gitlab-url', regex: /https?:\/\/gitlab\.(?!com\b)[a-z0-9.-]+/gi },
]

if (process.env.HYGIENE_EXTRA_DENY_REGEX) {
  RULES.push({
    name: 'extra-deny',
    regex: new RegExp(process.env.HYGIENE_EXTRA_DENY_REGEX, 'gi'),
  })
}

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .trim()
  .split('\n')
  .filter(Boolean)

const violations = []

for (const file of files) {
  if (!existsSync(file) || SKIP_FILES.has(file) || BINARY_EXTS.has(extname(file).toLowerCase()) || file === 'scripts/peek' || file === 'scripts/poke') {
    continue
  }
  const content = await readFile(file, 'utf8')
  const lines = content.split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    for (const rule of RULES) {
      rule.regex.lastIndex = 0
      const match = rule.regex.exec(line)
      if (match) {
        violations.push(`${file}:${i + 1} [${rule.name}] matched "${match[0]}"`)
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Public hygiene check failed:')
  for (const v of violations) {
    console.error(`  - ${v}`)
  }
  process.exit(1)
}

console.log(`Public hygiene check passed (${files.length} files scanned).`)
