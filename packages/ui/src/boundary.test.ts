import { readFileSync, readdirSync } from 'node:fs'
import { resolve, dirname, sep } from 'node:path'
import { isExportDeclaration, isImportDeclaration, isStringLiteral, type Node } from 'typescript/ast'
import { API } from 'typescript/sync'
import { describe, expect, it } from 'vitest'

const packageRoot = resolve('packages/ui')
const sourceRoot = resolve(packageRoot, 'src')
const manifest = JSON.parse(readFileSync(resolve(packageRoot, 'package.json'), 'utf8')) as {
  exports: Record<string, string | { types: string; import: string }>
  dependencies: Record<string, string>
  peerDependencies: Record<string, string>
}

function importedSources(api: API, file: string): string[] {
  using syntax = api.createSourceFileFromFile(file)
  const sources: string[] = []
  const visit = (node: Node) => {
    if ((isImportDeclaration(node) || isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined && isStringLiteral(node.moduleSpecifier)) {
      sources.push(node.moduleSpecifier.text)
    }
    node.forEachChild(visit)
  }
  visit(syntax.sourceFile)
  return sources
}

describe('reusable UI package boundary', () => {
  it('keeps public exports inside the package and resolves each exported entry', () => {
    for (const entry of Object.values(manifest.exports)) {
      for (const target of typeof entry === 'string' ? [entry] : Object.values(entry)) {
        const file = resolve(packageRoot, target)
        expect(file.startsWith(`${resolve(packageRoot, 'dist')}${sep}`)).toBe(true)
        expect(readFileSync(file, 'utf8').length).toBeGreaterThan(0)
      }
    }
  })

  it('does not import application code or undeclared runtime dependencies', () => {
    const dependencies = new Set([
      ...Object.keys(manifest.dependencies),
      ...Object.keys(manifest.peerDependencies),
    ])
    const files = (readdirSync(sourceRoot, { recursive: true }) as string[])
      .filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.'))
    using api = new API()
    for (const name of files) {
      const file = resolve(sourceRoot, name)
      for (const source of importedSources(api, file)) {
        if (source.startsWith('.')) {
          expect(resolve(dirname(file), source).startsWith(`${sourceRoot}${sep}`),
            `${name}: ${source} escapes the UI package`).toBe(true)
        } else {
          const dependency = source.startsWith('@')
            ? source.split('/').slice(0, 2).join('/')
            : source.split('/')[0]
          expect(dependencies.has(dependency), `${name}: undeclared dependency ${source}`).toBe(true)
        }
      }
    }
  })
})
