import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import { ref, computed } from 'vue'

const view = readFileSync(new URL('../src/views/website/Categories.vue', import.meta.url), 'utf8')
const script = view.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
function load({ confirm = async () => {}, response = { code: 0, data: true } } = {}) {
  const calls = [], successes = [], errors = [], confirmations = [], exports = {}
  const api = {
    permanentlyDeleteCategory: async id => { calls.push(id); return response },
    fetchCategoryCatalog: async () => { calls.push('refresh'); return [] },
  }
  const element = {
    ElMessage: { success: msg => successes.push(msg), error: msg => errors.push(msg) },
    ElMessageBox: { confirm: (...args) => { confirmations.push(args); return confirm() } },
  }
  const code = ts.transpileModule(script + '\nexport { remove, deletingId };', {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText
  vm.runInNewContext(code, { exports, require: name => {
    if (name === 'vue') return { ref, computed, onMounted: () => {} }
    if (name === 'vue-router') return { useRouter: () => ({}) }
    if (name === 'element-plus') return element
    if (name === '@/api/category') return api
    if (name === '@/composables/useCategoryThumbnail') return { useCategoryThumbnail: () => ({}) }
    return {}
  } })
  return { ...exports, calls, successes, errors, confirmations }
}
const row = { id: 2, name: 'Simple', nameZh: '简约', slug: 'simple' }

test('permanent deletion names the category, explains retained assets, and refreshes only after success', async () => {
  const ui = load()
  await ui.remove(row)
  assert.match(ui.confirmations[0][0], /简约.*永久删除.*无法恢复.*表盘、标签和图片资源会保留/)
  assert.equal(ui.confirmations[0][2].confirmButtonText, '彻底删除')
  assert.deepEqual(ui.calls, [2, 'refresh'])
  assert.deepEqual(ui.successes, ['分类已彻底删除'])
  assert.equal(ui.deletingId.value, null)
})

test('cancel and close never send a deletion or show an error', async () => {
  for (const action of ['cancel', 'close']) {
    const ui = load({ confirm: async () => { throw action } })
    await ui.remove(row)
    assert.deepEqual(ui.calls, [])
    assert.deepEqual(ui.errors, [])
    assert.equal(ui.deletingId.value, null)
  }
})

test('whole category is protected and repeated clicks cannot send duplicate requests', async () => {
  let finish
  const ui = load({ confirm: () => new Promise(resolve => { finish = resolve }) })
  await ui.remove({ ...row, slug: 'whole' })
  assert.equal(ui.confirmations.length, 0)
  const pending = ui.remove(row)
  await ui.remove(row)
  assert.equal(ui.confirmations.length, 1)
  finish()
  await pending
  assert.deepEqual(ui.calls, [2, 'refresh'])
})

test('server failure is visible and never reported as a successful deletion', async () => {
  const ui = load({ response: { code: 400, msg: '分类删除失败' } })
  await ui.remove(row)
  assert.deepEqual(ui.calls, [2])
  assert.deepEqual(ui.errors, ['分类删除失败'])
  assert.deepEqual(ui.successes, [])
  assert.equal(ui.deletingId.value, null)
})
