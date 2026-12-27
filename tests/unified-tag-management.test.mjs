import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const read = name => readFileSync(new URL(`../src/views/${name}`, import.meta.url), 'utf8')
const source = read('products/Products.vue')
function setup() {
  const start = source.indexOf('const independentCategories =')
  const end = source.indexOf('onMounted(async () =>', start)
  const code = ts.transpileModule(source.slice(start, end), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText
  const calls = [], errors = []
  const ctx = { ref: value => ({ value }), route: { query: {} }, selectedProducts: { value: [{ appId: 10 }, { appId: 11 }] }, total: { value: 120 }, ElMessage: { error: m => errors.push(m), warning: m => errors.push(m) }, fetchProducts: async () => {}, batchUpdateProductCategories: async body => { calls.push(body); return { code: 0, data: { matchedCount: 2, updatedCount: 1, failures: [{ appId: 11, reason: '分类超过 1 个' }] } } } }
  vm.createContext(ctx)
  vm.runInContext(code + '\nthis.state = { openCategoryBatch, submitCategoryBatch, categoryBatchScope, categoryBatchId, categoryBatchResult, appliedProductQuery, categoryBatchOperation };', ctx)
  return { ...ctx.state, calls, errors }
}
test('classification and tags have independent management and image ownership', () => {
  const category = read('website/Categories.vue'), tags = read('website/ProductTags.vue')
  const editor = readFileSync(new URL('../src/components/category/CategoryEditDialog.vue', import.meta.url), 'utf8')
  assert.match(category, /CategoryEditDialog/)
  assert.match(editor, /createCategory/)
  assert.match(editor, /CategoryCardEditor/)
  assert.match(category, /moveCategoryOrder/)
  assert.doesNotMatch(category, /createProductTag|displayEnabled/)
  assert.match(tags, /createProductTag/)
  assert.doesNotMatch(tags, /displayConfig|displayEnabled|CategoryCardEditor/)
})
test('selected batch sends only selected IDs and retains skipped reasons', async () => {
  const s = setup(); s.openCategoryBatch(); s.categoryBatchId.value = 3; await s.submitCategoryBatch()
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls[0])), { appIds: [10, 11], operation: 'ADD', categoryIds: [3] })
  assert.equal(s.categoryBatchResult.value.failures[0].appId, 11)
})
test('all-filtered operation snapshots applied filters independently from subsequent changes', async () => {
  const s = setup(); s.appliedProductQuery.value = { pageNum: 2, pageSize: 10, categoryId: 8, tagId: 9, userId: 7, categoryState: 'over_limit' }; s.openCategoryBatch(); s.categoryBatchScope.value = 'filtered'; s.categoryBatchId.value = 2; s.appliedProductQuery.value.categoryId = 99; await s.submitCategoryBatch()
  assert.equal(s.calls[0].filter.categoryId, 8)
  assert.equal(s.calls[0].filter.categoryState, 'over_limit')
  assert.equal(s.calls[0].filter.tagId, 9)
  assert.equal(s.calls[0].appIds, undefined)
})
test('replace supports clearing while empty ADD is rejected', async () => {
  const s = setup(); s.openCategoryBatch(); await s.submitCategoryBatch(); assert.equal(s.calls.length, 0)
  s.categoryBatchOperation.value = 'REPLACE'; await s.submitCategoryBatch(); assert.equal(s.calls.length, 1); assert.equal(s.calls[0].categoryIds.length, 0)
})

test('editing an app replaces its category with one ID', async () => {
  const s = setup()
  s.openCategoryBatch([{ appId: 11, categories: [{ id: 2 }] }])
  assert.equal(s.categoryBatchId.value, 2)
  s.categoryBatchId.value = 4
  await s.submitCategoryBatch()
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls[0])), { appIds: [11], operation: 'REPLACE', categoryIds: [4] })
})
