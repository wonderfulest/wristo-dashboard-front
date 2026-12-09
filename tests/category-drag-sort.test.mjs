import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/views/website/Categories.vue', import.meta.url), 'utf8')
const logic = source.slice(source.indexOf('const fetchCategories = async'), source.indexOf('const fetchTags = async'))
const js = ts.transpile(logic, { target: ts.ScriptTarget.ES2022 })
function setup({ failAt, failRead = false } = {}) {
  let stored = [{ id: 1, sort: 10 }, { id: 2, sort: 10 }, { id: 3, sort: 0 }]
  const calls = [], messages = []
  const state = {
    allCategories: { value: structuredClone(stored) }, categoryLoading: { value: false },
    categorySortSaving: { value: false }, categoryOrderReady: { value: true },
    draggedCategoryId: { value: null },
    ElMessage: { success: message => messages.push(['success', message]), error: message => messages.push(['error', message]) },
    updateCategory: async (id, patch) => {
      calls.push({ id, patch })
      if (calls.length === failAt) throw new Error('save failed')
      Object.assign(stored.find(row => row.id === id), patch)
    },
    fetchCategoryPage: async () => {
      if (failRead) throw new Error('read failed')
      return { data: { list: structuredClone(stored).sort((a, b) => b.sort - a.sort), total: stored.length } }
    },
  }
  vm.createContext(state)
  vm.runInContext(js + '\nglobalThis.actions = { moveCategory, startCategoryDrag, handleCategoryDrop, categoryDropIndex };', state)
  return { state, calls, messages, stored: () => stored }
}

test('moving down persists descending, distinct sort values and reloads the saved order', async () => {
  const { state, calls, messages } = setup()
  await state.actions.moveCategory(0, 2)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [2, 3, 1])
  assert.deepEqual(Array.from(state.allCategories.value, row => row.sort), [3, 2, 1])
  assert.equal(calls.length, 3)
  assert.ok(calls.every(call => Object.keys(call.patch).join() === 'sort'))
  assert.equal(messages[0][0], 'success')
  assert.equal(state.categorySortSaving.value, false)
})

test('moving up works; unchanged positions and out-of-range moves do not write', async () => {
  const { state, calls } = setup()
  await state.actions.moveCategory(2, 0)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [3, 1, 2])
  calls.length = 0
  await state.actions.moveCategory(0, 0)
  await state.actions.moveCategory(0, -1)
  await state.actions.moveCategory(2, 3)
  assert.equal(calls.length, 0)
})

test('partial failure reports failure and displays the actual persisted order', async () => {
  const { state, calls, messages, stored } = setup({ failAt: 2 })
  await state.actions.moveCategory(0, 2)
  assert.equal(calls.length, 2)
  assert.ok(messages.every(message => message[0] === 'error'))
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), stored().slice().sort((a, b) => b.sort - a.sort).map(row => row.id))
  assert.equal(state.categorySortSaving.value, false)
})

test('failed reload disables additional sorting until a successful load', async () => {
  const { state, calls } = setup({ failRead: true })
  await state.actions.moveCategory(0, 2)
  assert.equal(state.categoryOrderReady.value, false)
  calls.length = 0
  await state.actions.moveCategory(0, 1)
  assert.equal(calls.length, 0)
})

test('concurrent moves are ignored while saving', async () => {
  const { state, calls } = setup()
  const saving = state.actions.moveCategory(0, 2)
  assert.equal(state.categorySortSaving.value, true)
  await state.actions.moveCategory(0, 1)
  await saving
  assert.equal(calls.length, 3)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [2, 3, 1])
})

test('drop ignores headers and uses the dragged category id to identify the source', async () => {
  const { state } = setup()
  assert.equal(state.actions.categoryDropIndex({ target: { closest: () => null } }), -1)
  state.actions.startCategoryDrag({ dataTransfer: { setData() {} } }, 1)
  let prevented = false
  state.actions.handleCategoryDrop({ target: { closest: () => ({ sectionRowIndex: 2 }) }, preventDefault() { prevented = true } })
  // Drain the sequential mocked requests and final reload.
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(prevented, true)
  assert.equal(state.draggedCategoryId.value, null)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [2, 3, 1])
})
