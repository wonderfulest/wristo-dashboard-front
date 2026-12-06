import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const exports = {}
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/views/iwatch/watchfaceImport.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports })
const { buildImportedDraft } = exports
const draft = { revision: 7, series: [{ id: 'a', designs: [] }, { id: 'b', designs: [{ id: 'old', name: 'Existing' }] }] }
const details = { id: 'new', seriesID: 'b', name: ' Moon ', subtitle: '', story: '', accessPolicy: 'pro' }
const inspection = { baseFace: 'whistler-digital', color: 'multicolor', dependencies: [{ position: 'center', name: 'Lumy', bundleID: 'com.appatakkars.lumy.watchkitapp', system: false }, { position: 'date', name: 'Calendar', bundleID: 'com.apple.nanotimekit.internal', system: true }] }
test('imports to selected series, preserves edits and revision, stores dependencies without publishing or verification', () => {
  const next = buildImportedDraft(draft, details, inspection, { id: 'pack' }, { id: 'preview' })
  const design = next.series[1].designs[1]
  assert.equal(draft.series[1].designs.length, 1)
  assert.equal(next.revision, 7)
  assert.equal(next.series[0].designs.length, 0)
  assert.equal(design.name, 'Moon')
  assert.equal(design.cms.status, 'draft')
  assert.equal(design.cms.deviceVerified, false)
  assert.equal(design.cms.rightsConfirmed, false)
  assert.equal(design.cms.accessPolicy, 'pro')
  assert.equal(design.cms.packageAssetID, 'pack')
  assert.equal(design.cms.previewAssetID, 'preview')
  assert.equal(design.package.componentDependencies.length, 2)
  assert.match(design.template.setup[0], /Lumy/)
  assert.doesNotMatch(design.template.setup[0], /Calendar/)
})
test('rejects missing fields and duplicate IDs without changing existing draft', () => {
  for (const change of [{ name: ' ' }, { seriesID: 'missing' }, { id: 'old' }]) assert.throws(() => buildImportedDraft(draft, { ...details, ...change }, inspection, { id: 'pack' }, { id: 'preview' }))
  assert.equal(draft.series[1].designs.length, 1)
})
