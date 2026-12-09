import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const source = readFileSync(new URL('../src/api/category.ts', import.meta.url), 'utf8')
function load(responses) {
  const calls = [], exports = {}
  const instance = { get: async (...args) => { calls.push(args); return responses.shift() } }
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } })
  vm.runInNewContext(outputText, { exports, require: () => ({ default: instance }) })
  return { api: exports, calls }
}
test('admin catalog includes inactive categories and images across all pages', async () => {
  const { api, calls } = load([
    { code: 0, data: { pages: 2, list: [{ id: 1, isActive: 1 }] } },
    { code: 0, data: { pages: 2, list: [{ id: 2, isActive: 0, hero: { id: 9 } }] } },
  ])
  const result = await api.fetchCategoryCatalog()
  assert.equal(result.length, 2)
  assert.equal(result[1].hero.id, 9)
  assert.equal(result[1].isActive, 0)
  assert.ok(calls.every(([url]) => url === '/admin/categories/page?populate=image'))
  assert.deepEqual(calls.map(([, config]) => config.params.pageNum), [1, 2])
  assert.ok(calls.every(([, config]) => config.params.orderBy === 'sort desc,id desc'))
})
test('catalog fails rather than publishing a partial list when a later page fails', async () => {
  const { api } = load([{ code: 0, data: { pages: 2, list: [{ id: 1 }] } }, { code: 500, msg: 'offline' }])
  await assert.rejects(api.fetchCategoryCatalog(), /offline/)
})

test('category move neighbors use the same descending order as the server mutex', () => {
  const view = readFileSync(new URL('../src/views/website/Categories.vue', import.meta.url), 'utf8')
  const expression = view.match(/\.sort\(\(a,b\) => ([^)]+)\)/)[1]
  const compare = new Function('a', 'b', `return ${expression}`)
  assert.deepEqual([{ id: 1, sort: 10 }, { id: 3, sort: 20 }, { id: 2, sort: 20 }].sort(compare).map(c => c.id), [3, 2, 1])
})
