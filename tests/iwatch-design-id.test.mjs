import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import { ref, computed, watch } from 'vue'
const helper = readFileSync(new URL('../src/views/iwatch/designId.ts', import.meta.url), 'utf8').replace('export function', 'function')
const context = {}
vm.runInNewContext(ts.transpileModule(helper + '\nglobalThis.allocate = nextDesignId', { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context)
const allocate = context.allocate
const series = (...ids) => [{ designs: ids.map(id => ({ id })) }]
test('empty and legacy-only catalogs start at 100000', () => {
  assert.equal(allocate([]), '100000')
  assert.equal(allocate(series('photo-coast', 'design-123', '000064')), '100000')
})
test('uses maximum across every series and adds steps 1 through 9', () => {
  const groups = [...series('100200', '100010'), ...series('100350', 'legacy')]
  for (let step = 1; step <= 9; step++) assert.equal(allocate(groups, () => (step - 0.5) / 9), String(100350 + step))
})
test('near exhaustion stays six digits, then fails clearly', () => {
  assert.equal(allocate(series('999998'), () => 0.999), '999999')
  assert.equal(allocate(series('999995'), () => 0), '999996')
  assert.throws(() => allocate(series('999999')), /ID 已用尽/)
})
function page() {
  const errors = []
  const ctx = { ref, computed, watch, nextDesignId: groups => allocate(groups, () => 0),
    onMounted() {}, onBeforeUnmount() {}, onBeforeRouteLeave() {},
    emptyCMS: () => ({}), saveDraft: async draft => ({ ...JSON.parse(JSON.stringify(draft)), revision: draft.revision + 1 }),
    ElMessage: { success() {}, error: message => errors.push(message) },
  }
  const source = readFileSync(new URL('../src/views/iwatch/Content.vue', import.meta.url), 'utf8')
    .split('<script setup lang="ts">')[1].split('</script>')[0].replace(/^import .*\n/gm, '')
  vm.runInNewContext(ts.transpileModule(source + '\nglobalThis.page = { draft, selected, editor, error, editDesign, applyDesign };', { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, ctx)
  const p = ctx.page
  p.draft.value = { revision: 35, series: [{ id: 'one', designs: [{ id: '100200', name: 'Existing', cms: {} }] }, { id: 'two', designs: [{ id: '100300', name: 'Other', cms: {} }] }] }
  p.selected.value = 'one'
  return { p, errors }
}
test('new editor uses global maximum; unapublished additions advance it; edits retain ID', async () => {
  const { p } = page()
  p.editDesign(); assert.equal(p.editor.value.id, '100301')
  p.editor.value.name = 'New'; await p.applyDesign()
  p.editDesign(); assert.equal(p.editor.value.id, '100302')
  p.editDesign(p.draft.value.series[0].designs[0]); assert.equal(p.editor.value.id, '100200')
})
test('exhaustion does not open an editor; duplicate guard remains effective', () => {
  const { p, errors } = page()
  p.editDesign(); p.editor.value.name = 'Duplicate'; p.editor.value.id = '100300'; p.applyDesign()
  assert.equal(errors[0], '款式 ID 重复')
  assert.equal(p.draft.value.series[0].designs.length, 1)
  p.editor.value = null; p.draft.value.series[1].designs[0].id = '999999'
  p.editDesign(); assert.equal(p.editor.value, null); assert.match(p.error.value, /ID 已用尽/)
})
