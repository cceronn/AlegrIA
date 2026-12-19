import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {currentVersion,releases} from '../web/releases.mjs'

test('La versión visible coincide con la documentación y el registro técnico',async()=>{
  const read=path=>readFile(new URL(path,import.meta.url),'utf8')
  const [readme,changelog,html]=await Promise.all([read('../README.md'),read('../CHANGELOG.md'),read('../web/index.html')])
  assert.ok(readme.startsWith('# AlegrIA · '+currentVersion))
  assert.ok(changelog.includes('## v'+currentVersion+' ·'))
  assert.ok(releases[0][1].includes(currentVersion))
  assert.ok(releases[0][2])
  assert.ok(html.includes('id="currentVersion"'))
  assert.ok(!html.includes('releaseHistory'))
})
