import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import { ref, computed, watch } from 'vue'

function page(options = {}) {
  const calls = [], messages = []
  const initial = { revision: 3, series: [{ id: 'series', designs: [{ id: 'face', cms: { status: 'published' } }] }] }
  let saved = structuredClone(initial)
  const api = {
    checkDraft: async () => { if (options.checkError) throw new Error('check unavailable'); return options.issues || [] },
    getDraft: async () => { if (options.reloadError) throw new Error('reload failed'); return structuredClone(saved) },
    listAssets: async () => [], listPublications: async () => [],
    saveDraft: async d => { calls.push(['save', d.revision]); if (options.saveError) throw new Error('save conflict'); saved = { ...JSON.parse(JSON.stringify(d)), revision: 4 }; return structuredClone(saved) },
    publishDraft: async (revision, note) => { calls.push(['publish', revision, note]); if (options.publishError) throw new Error('validation rejected'); return { version: 8 } },
  }
  let source = readFileSync(new URL('../src/views/iwatch/Content.vue', import.meta.url), 'utf8').split('<script setup lang="ts">')[1].split('</script>')[0]
  source = source.replace(/^import .*\n/gm, '')
  source += '\n globalThis.page = { draft, baseline, ready, busy, dirty, error, note, editor, publish, selected, includeSeries, checkIssues, preflight, editDesign, applyDesign, load };'
  const context = { ...api, ref, computed, watch, Error, JSON, structuredClone,
    onMounted() {}, onBeforeUnmount() {}, onBeforeRouteLeave() {},
    ElMessage: { success: value => messages.push(value), error: value => messages.push(value) },
    ElMessageBox: { confirm: async () => { calls.push(['confirm']); if (options.cancel) throw new Error('cancel') } },
  }
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context)
  const p = context.page
  p.draft.value = structuredClone(initial); p.baseline.value = JSON.stringify(initial); p.ready.value = true
  p.note.value = 'release'
  return { p, calls, messages }
}

test('one click saves dirty content then publishes the returned revision', async () => {
  const { p, calls, messages } = page()
  p.draft.value.series[0].designs[0].name = 'Updated'
  await p.publish()
  assert.deepEqual(calls, [['save', 3], ['publish', 4, 'release']])
  assert.equal(p.dirty.value, false); assert.equal(p.busy.value, false)
  assert.match(messages[0], /版本 8，共 1 款/)
})
test('unchanged draft publishes without another save or confirmation', async () => {
  const { p, calls } = page(); await p.publish()
  assert.deepEqual(calls, [['publish', 3, 'release']])
})
test('save conflict prevents publication and preserves local edits', async () => {
  const { p, calls } = page({ saveError: true }); p.draft.value.series[0].name = 'Changed'
  await p.publish()
  assert.deepEqual(calls, [['save', 3]]); assert.equal(p.dirty.value, true)
  assert.match(p.error.value, /尚未发布.*save conflict/)
})
test('publication rejection retains saved revision and release note for retry', async () => {
  const { p, messages } = page({ publishError: true }); p.draft.value.series[0].name = 'Changed'
  await p.publish()
  assert.equal(p.draft.value.revision, 4); assert.equal(p.dirty.value, false)
  assert.equal(p.note.value, 'release'); assert.equal(messages.length, 0)
  assert.match(p.error.value, /已保存草稿保留.*validation rejected/)
})
test('duplicate clicks cannot submit twice', async () => {
  const { p, calls } = page(); await Promise.all([p.publish(), p.publish()])
  assert.equal(calls.length, 1)
})
test('empty catalog cancellation does not save or publish', async () => {
  const { p, calls } = page({ cancel: true }); p.draft.value.series = []
  await p.publish(); assert.deepEqual(calls, [['confirm']]); assert.equal(p.busy.value, false)
})
test('unapplied editor content prevents publishing', async () => {
  const { p, calls } = page(); p.editor.value = { name: 'editing' }
  await p.publish(); assert.deepEqual(calls, [])
})
test('post-publication reload failure still reports successful publication separately', async () => {
  const { p, messages } = page({ reloadError: true }); await p.publish()
  assert.match(messages[0], /已发布到 App/); assert.equal(p.error.value, 'reload failed')
})

test('series selection changes statuses but preserves attestations and other series', () => {
  const { p } = page()
  p.draft.value.series.push({ id: 'other', designs: [{ id: 'other-face', cms: { status: 'draft' } }] })
  p.selected.value = 'series'
  p.draft.value.series[0].designs.push({ id: 'studio', studioUid: 'design', cms: { status: 'draft', deviceVerified: true } })
  const cms = p.draft.value.series[0].designs[0].cms
  Object.assign(cms, { status: 'draft', rightsConfirmed: false, deviceVerified: false })
  p.includeSeries()
  assert.equal(p.draft.value.series[0].designs[1].cms.status, 'draft')
  assert.equal(cms.status, 'published'); assert.equal(cms.rightsConfirmed, false); assert.equal(cms.deviceVerified, false)
  assert.equal(p.draft.value.series[1].designs[0].cms.status, 'draft')
})
test('preflight blockers prevent saving and publishing', async () => {
  const { p, calls } = page({ issues: [{ designID: 'face', message: 'Rights confirmation required' }] })
  p.draft.value.series[0].name = 'Changed'
  await p.publish()
  assert.deepEqual(calls, []); assert.equal(p.dirty.value, true); assert.equal(p.checkIssues.value.length, 1)
})
test('preflight transport failure prevents publication', async () => {
  const { p, calls } = page({ checkError: true }); await p.publish()
  assert.deepEqual(calls, []); assert.match(p.error.value, /尚未发布/)
})

function editExisting(p) {
  p.selected.value = 'series'
  p.draft.value.series[0].designs[0].name = 'Modular'
  p.editDesign(p.draft.value.series[0].designs[0])
  p.editor.value.subtitle = '今天，专注一件事'
  p.editor.value.story = '模块化布局与日常组件'
}
test('saving design persists descriptions across reopening and server reload without publishing', async () => {
  const { p, calls } = page()
  editExisting(p)
  await p.applyDesign()
  assert.deepEqual(calls, [['save', 3]])
  assert.equal(p.editor.value, null)
  assert.equal(p.dirty.value, false)
  await p.load()
  p.editDesign(p.draft.value.series[0].designs[0])
  assert.equal(p.editor.value.subtitle, '今天，专注一件事')
  assert.equal(p.editor.value.story, '模块化布局与日常组件')
})
test('failed design save keeps descriptions open for retry and preserves other edits', async () => {
  const { p, calls } = page({ saveError: true })
  editExisting(p)
  p.draft.value.series[0].story = 'Other pending edit'
  await p.applyDesign()
  assert.deepEqual(calls, [['save', 3]])
  assert.equal(p.editor.value.subtitle, '今天，专注一件事')
  assert.equal(p.editor.value.story, '模块化布局与日常组件')
  assert.equal(p.draft.value.series[0].story, 'Other pending edit')
  assert.match(p.error.value, /save conflict/)
  assert.equal(p.busy.value, false)
})
test('repeated design save clicks submit only once', async () => {
  const { p, calls } = page()
  editExisting(p)
  await Promise.all([p.applyDesign(), p.applyDesign()])
  assert.deepEqual(calls, [['save', 3]])
})
