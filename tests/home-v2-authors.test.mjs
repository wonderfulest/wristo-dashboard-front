import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { ref, watch, nextTick } from 'vue'

const source = fs.readFileSync(new URL('../src/views/website/DailyHomeCenter.vue', import.meta.url), 'utf8')
const code = ts.transpileModule(source.slice(source.indexOf('const showAuthors ='), source.indexOf('type Week =')), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText

test('authors load by default and reuse results across recommendation changes', async () => {
  const requests = []
  const rows = ref([{ products: [{ appId: 1 }, { appId: 1 }] }])
  const instance = { get: async url => {
    requests.push(url)
    return { user: { nickname: ' ', username: 'Bob' } }
  }, post: async (_, ids) => {
    requests.push(ids)
    return { 1: { authorName: 'Alice' } }
  } }
  const { showAuthors, authors } = new Function('ref', 'watch', 'previewRows', 'tab', 'instance', 'endpoint', 'data', 'details',
    code + '\nreturn { showAuthors, authors }')(ref, watch, rows, ref('preview'), instance, '', value => value, ref({}))
  assert.equal(showAuthors.value, true)
  await nextTick()
  assert.equal(authors.value[1], 'Alice')
  showAuthors.value = false
  await nextTick()
  rows.value[0].products.push({ appId: 2 })
  await nextTick()
  assert.deepEqual(requests, [[1]])
  showAuthors.value = true
  await nextTick()
  await nextTick()
  assert.deepEqual(requests, [[1], [2], '/admin/products/get-by-appid/2?populate=user'])
  assert.equal(authors.value[2], 'Bob')
})
