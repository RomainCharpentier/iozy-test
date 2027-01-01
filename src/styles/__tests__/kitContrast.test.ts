import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Les styles sont lus comme du texte : jsdom ne calcule pas les couleurs,
// on vérifie donc que chaque règle s'appuie sur les jetons que le kit contrôle.
const root = resolve(process.cwd(), 'src')
const read = (path: string) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n')

function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`)
  expect(start, `règle ${selector} introuvable`).toBeGreaterThan(-1)
  return css.slice(start, css.indexOf('\n}', start))
}

function moduleFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return moduleFiles(path)
    return name.endsWith('.module.scss') ? [path] : []
  })
}

describe('styles IozyTest - contrastes du kit', () => {
  const header = read('components/layout/Header.module.scss')

  it('écrit les boutons de l’en-tête en encre du texte, pas accent-ink', () => {
    const css = rule(header, '.iconBtn')
    expect(css).toContain('color: var(--iozy-text-dim);')
    expect(css).not.toContain('--accent-ink')
  })

  it('pose les étiquettes des places avec l’encre de leur fond', () => {
    const css = read('pages/GamePage/ui/Seats.module.scss')
    for (const tone of ['ok', 'danger']) {
      expect(css).toContain(`background: var(--iozy-${tone});\n    color: var(--iozy-${tone}-ink);`)
    }
  })

  it('prend un anneau de focus en accent plein (3:1), pas une teinte à 30 %', () => {
    const tokens = read('styles/design-tokens.scss')
    expect(tokens).toContain('--focus-ring: 0 0 0 2px var(--iozy-accent);')
    expect(tokens).not.toMatch(/--focus-ring:[^;]*alpha/)
  })

  it("n'utilise plus de teintes rouge, verte ou ambre codées en dur", () => {
    const hardCoded = /rgba\(\s*(239,\s*68,\s*68|16,\s*185,\s*129|245,\s*158,\s*11)\s*,/
    const offenders = moduleFiles(root).filter((file) => hardCoded.test(readFileSync(file, 'utf8')))
    expect(offenders).toEqual([])
  })

  it('écrit en danger-text le texte posé sur la teinte danger', () => {
    const files: Array<[string, string]> = [
      ['components/common/ConfirmDialog.module.scss', '.iconDanger'],
      ['pages/EditorPage/CategoryManager.module.scss', '.youtubeErrorMessage'],
      ['pages/LibraryPage/EditSheet.module.scss', '.youtubeErrorMessage'],
    ]
    for (const [file, selector] of files) {
      const css = read(file)
      const block = rule(css, selector)
      expect(block).toContain('background: var(--error-alpha);')
      expect(block).toContain('color: var(--error-text);')
    }
  })

  // Le panneau télé s'est retrouvé sans fond, derrière la scène : ses classes étaient parties
  it('ne cite dans la coquille que des classes qui existent', () => {
    const dir = join(root, 'components/layout')
    const missing = readdirSync(dir)
      .filter((file) => file.endsWith('.tsx'))
      .flatMap((file) => {
        const code = readFileSync(join(dir, file), 'utf8')
        return [...code.matchAll(/import (\w+) from '@\/([^']+\.module\.scss)'/g)].flatMap(
          ([, name, path]) => {
            const css = read(path)
            return [...code.matchAll(new RegExp(`\\b${name}\\.(\\w+)`, 'g'))]
              .filter(([, used]) => !new RegExp(`\\.${used}\\b`).test(css))
              .map(([use]) => `${file} : ${use}`)
          }
        )
      })
    expect(missing).toEqual([])
  })

  // Sans ce rôle, la charte dessine une case à cocher par-dessus l'interrupteur
  it('un interrupteur dit son rôle', () => {
    const missing = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.tsx'))
      .flatMap(
        (file) => readFileSync(join(root, file), 'utf8').match(/<input\b[^>]*\.switch\}/g) ?? []
      )
      .filter((input) => !input.includes('role="switch"'))
    expect(missing).toEqual([])
  })
})
