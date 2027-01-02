import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { basename, dirname, posix, resolve } from 'node:path'

const args = process.argv.slice(2)
assert(args.length === 2 && args[0] === '--out-dir', 'Use pack:check --out-dir <directory>')
const output = resolve(args[1])
await mkdir(output, { recursive: true })

const packages = ['core', 'ui']
for (const name of packages) {
  const cwd = resolve('packages', name)
  const npm = (args) => execFileSync('npm', args, { cwd, encoding: 'utf8' })
  const [dryRun] = JSON.parse(npm(['pack', '--dry-run', '--json', '--ignore-scripts']))
  const packed = execFileSync('pnpm', ['pack', '--pack-destination', output], { cwd, encoding: 'utf8' })
  const archive = packed.trim().split('\n').at(-1)
  const members = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n')
  const files = new Set(members.map((member) => {
    assert(member.startsWith('package/'), `Unexpected archive path: ${member}`)
    return member.slice('package/'.length)
  }))
  const manifest = JSON.parse(execFileSync('tar', ['-xOzf', archive, 'package/package.json'], { encoding: 'utf8' }))

  const packageName = name === 'ui' ? 'react' : name
  assert.equal(manifest.name, `@sintezza/platform-ui-${packageName}`)
  assert.equal(basename(archive), `sintezza-platform-ui-${packageName}-${manifest.version}.tgz`)
  assert(!manifest.private)
  assert.equal(manifest.type, 'module')
  for (const [dependency, version] of Object.entries(manifest.dependencies ?? {})) {
    assert(!/^(workspace|file|link|git[^:]*):/.test(version), `Non-portable dependency: ${dependency}`)
  }
  for (const member of files) {
    assert(/^(dist\/[^.][\w./-]*|package\.json|README\.md|CHANGELOG\.md|LICENSE|ui-policy\.json|UI_STACK\.md)$/.test(member)
      && !/(^|\/)\.{1,2}(\/|$)/.test(member), `Unexpected archive member: ${member}`)
  }
  assert([...files].some((file) => file.endsWith('.woff2')), 'Bundled WOFF2 fonts are missing')
  assert(![...files].some((file) => file.endsWith('.woff')), 'Legacy WOFF fonts were bundled')
  assert.deepEqual([...files].sort(), dryRun.files.map(({ path }) => path).sort())

  for (const entry of Object.values(manifest.exports)) {
    const targets = typeof entry === 'string' ? [entry] : [entry.types, entry.import]
    for (const target of targets) {
      assert(target?.startsWith('./') && files.has(target.slice(2)), `Missing export: ${target}`)
    }
    if (typeof entry === 'string' && entry.endsWith('.css')) {
      const css = await readFile(resolve(cwd, entry), 'utf8')
      assert(!/@(?:source|import)\b/.test(css), `Unresolved CSS dependency: ${entry}`)
      if (entry === './dist/fonts.css' || (name === 'ui' && entry === './dist/styles.css')) {
        const faces = css.match(/@font-face\s*\{[^}]+\}/g) ?? []
        assert.equal(faces.length, 18, `Expected 18 IBM Plex font faces in ${entry}`)
        for (const face of faces) {
          assert.match(face, /unicode-range:\s*U\+/i)
          assert.match(face, /ibm-plex-(?:sans|mono)-(?:cyrillic|latin-ext|latin)-(?:400|500|600)-normal-[\w-]+\.woff2/)
        }
      }
      if (name === 'ui' && entry === './dist/styles.css') {
        assert.match(css, /\bb\s*,\s*strong\s*\{\s*font-weight:\s*600\s*;?\s*\}/)
      }
      for (const [, value] of css.matchAll(/url\(["']?([^)"']+)["']?\)/g)) {
        const target = posix.join(dirname(entry), value)
        assert(!value.startsWith('/') && files.has(target), `Missing CSS asset: ${value}`)
      }
    }
  }

  if (name === 'core') {
    for (const file of ['ui-policy.json', 'UI_STACK.md']) {
      assert(files.has(file) && manifest.exports['./' + file] === './' + file)
    }
  }

  if (name === 'ui') {
    assert.equal(manifest.peerDependencies.recharts, '>=3.0.0 <4')
    assert.equal(manifest.peerDependenciesMeta.recharts.optional, true)
    assert(!Object.hasOwn(manifest.dependencies, 'recharts'))
    assert(manifest.exports['./charts'], 'Missing charts subpath')

    const sources = new Map(await Promise.all(
      [...files].filter(file => file.endsWith('.js')).map(async file =>
        [file, await readFile(resolve(cwd, file), 'utf8')]),
    ))
    function reachesRecharts(target, visited = new Set()) {
      if (visited.has(target)) return false
      visited.add(target)
      const source = sources.get(target)
      assert(source, `Missing JS entry or chunk: ${target}`)
      const imports = source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(["'])([^"']+)\1/g)
      for (const [, , specifier] of imports) {
        if (specifier === 'recharts' || specifier.startsWith('recharts/')) return true
        if (specifier.startsWith('.') && reachesRecharts(posix.join(dirname(target), specifier), visited)) return true
      }
      return false
    }

    assert(reachesRecharts(manifest.exports['./charts'].import.slice(2)), 'Charts must use the external peer')
    assert(!reachesRecharts(manifest.exports['.'].import.slice(2)), 'Root import reaches Recharts')
  }

  console.log(`${manifest.name}@${manifest.version}: ${files.size} files, ${dryRun.size} bytes`)
}
