import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('la versión y los cambios de la entrega aparecen en la web y la documentación', async () => {
  const element = () => ({ textContent: '', children: [], append(...items) { this.children.push(...items) } })
  const version = element()
  const history = element()
  const previousDocument = globalThis.document
  globalThis.document = {
    querySelector: selector => selector === '#currentVersion' ? version : history,
    createElement: element
  }
  try {
    const { currentVersion } = await import('../web/releases.mjs')
    const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8')
    const changelog = await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
    assert.equal(version.textContent, currentVersion)
    assert.ok(readme.startsWith(`# AlegrIA · ${currentVersion}`))
    assert.ok(changelog.includes(`## v${currentVersion} ·`))
    const latest = history.children[0]
    const versions = latest.children[1].textContent.split(' · ')
    assert.ok(versions.includes(currentVersion))
    for (const number of versions) {
      assert.ok(latest.children.slice(2).some(item => item.textContent.startsWith(`${number} · `)), `Falta el resumen web de ${number}`)
    }
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
  }
})
