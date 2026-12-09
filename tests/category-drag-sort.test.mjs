import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/views/website/Categories.vue', import.meta.url), 'utf8')
const logic = source.slice(source.indexOf('const fetchCategories = async'), source.indexOf('const fetchTags = async'))
const js = ts.transpile(logic, { target: ts.ScriptTarget.ES2022 })
function setup({ failAt, failRead = false, failMove = false, rebalance = false } = {}) {
  let stored = [{ id: 1, sort: 10 }, { id: 2, sort: 10 }, { id: 3, sort: 0 }]
  const calls = [], messages = [], moves = []; let reads = 0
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
    moveCategoryOrder: async (id, neighbors) => {
      moves.push({ id, ...neighbors })
      if (failMove) throw new Error('move failed')
      const sorts = rebalance
        ? [{ id: 2, sort: 3000000 }, { id: 3, sort: 2000000 }, { id: 1, sort: 1000000 }]
        : [{ id, sort: neighbors.previousId === null ? 1000010 : -1000000 }]
      for (const patch of sorts) Object.assign(stored.find(row => row.id === patch.id), patch)
      return { data: { sorts, rebalanced: rebalance } }
    },
    fetchCategoryPage: async () => {
      reads++
      if (failRead) throw new Error('read failed')
      return { data: { list: structuredClone(stored).sort((a, b) => b.sort - a.sort), total: stored.length } }
    },
  }
  vm.createContext(state)
  vm.runInContext(js + '\nglobalThis.actions = { moveCategory, startCategoryDrag, handleCategoryDrop, categoryDropIndex };', state)
  return { state, calls, moves, messages, reads: () => reads, stored: () => stored }
}

test('moving down sends one move request and does not reload the list', async () => {
  const { state, calls, moves, reads, messages } = setup()
  await state.actions.moveCategory(0, 2)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [2, 3, 1])
  assert.deepEqual(moves, [{ id: 1, previousId: 3, nextId: null }])
  assert.equal(calls.length, 0)
  assert.equal(reads(), 0)
  assert.equal(state.allCategories.value[2].sort, -1000000)
  assert.equal(messages[0][0], 'success')
  assert.equal(state.categorySortSaving.value, false)
})

test('moving up uses destination neighbors; invalid and unchanged moves do not write', async () => {
  const { state, calls, moves } = setup()
  await state.actions.moveCategory(2, 0)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [3, 1, 2])
  assert.deepEqual(moves, [{ id: 3, previousId: null, nextId: 1 }])
  moves.length = 0
  await state.actions.moveCategory(0, 0)
  await state.actions.moveCategory(0, -1)
  await state.actions.moveCategory(2, 3)
  assert.equal(moves.length + calls.length, 0)
})

test('middle move sends both destination neighbors', async () => {
  const { state, moves } = setup()
  await state.actions.moveCategory(0, 1)
  assert.deepEqual(moves, [{ id: 1, previousId: 2, nextId: 3 }])
})

test('rebalance response updates local weights without reloading category details', async () => {
  const { state, reads } = setup({ rebalance: true })
  await state.actions.moveCategory(0, 2)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.sort), [3000000, 2000000, 1000000])
  assert.equal(reads(), 0)
})

test('failed move reloads actual persisted order and never reports success', async () => {
  const { state, calls, moves, messages, reads } = setup({ failMove: true })
  await state.actions.moveCategory(0, 2)
  assert.equal(moves.length, 1)
  assert.equal(calls.length, 0)
  assert.equal(reads(), 1)
  assert.ok(messages.every(message => message[0] === 'error'))
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [1, 2, 3])
  assert.equal(state.categorySortSaving.value, false)
})

test('failed recovery restores original rows and disables sorting until a successful load', async () => {
  const { state, moves } = setup({ failMove: true, failRead: true })
  await state.actions.moveCategory(0, 2)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [1, 2, 3])
  assert.equal(state.categoryOrderReady.value, false)
  moves.length = 0
  await state.actions.moveCategory(0, 1)
  assert.equal(moves.length, 0)
})

test('concurrent moves are ignored while saving', async () => {
  const { state, moves } = setup()
  const saving = state.actions.moveCategory(0, 2)
  assert.equal(state.categorySortSaving.value, true)
  assert.deepEqual(Array.from(state.allCategories.value, row => row.id), [2, 3, 1])
  await state.actions.moveCategory(0, 1)
  await saving
  assert.equal(moves.length, 1)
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
