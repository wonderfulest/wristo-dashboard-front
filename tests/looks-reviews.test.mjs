import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/views/looks/LooksReviews.vue', import.meta.url), 'utf8')
const script = source.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '')
const js = ts.transpileModule(script, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
const review = { id: 1, user_id: 2, state: 'archived', media_id: 'uuid-media-1', media_type: 'image' }
function setup(api = {}) {
  const watches = [], revoked = [], created = []
  let unmount
  class MediaURL extends URL {
    static createObjectURL(blob) { const url = `blob:preview-${created.length}`; created.push({ blob, url }); return url }
    static revokeObjectURL(url) { revoked.push(url) }
  }
  const context = vm.createContext({
    useRoute: () => ({ query: {} }),
    ref: value => ({ value }), onMounted() {}, onBeforeUnmount: fn => { unmount = fn },
    watch: (ref, fn) => watches.push({ ref, fn }), URL: MediaURL, AbortController,
    ElMessage: { success() {} },
    ElMessageBox: { confirm: async () => {}, prompt: async () => ({ value: '  内容违规  ' }) },
    listLookReviews: async (_, __, page) => ({ data: { items: [], hasMore: false, page } }),
    getLookReview: async (_, id) => ({ data: { ...review, id } }),
    getLookReviewMedia: async () => new Blob(['photo'], { type: 'image/jpeg' }),
    decideLookReview: async () => ({ data: true }), ...api,
  })
  vm.runInContext(`${js}\nthis.page = { publisherId, appId, method, changeMethod, thumbnails, load, openDetail, type, state, items, current, visible, imageUrl, videoUrl, detailError }`, context)
  return { p: context.page, created, revoked, unmount: () => unmount(), close: () => watches.forEach(({ ref, fn }) => { if (ref === context.page.visible) fn(false) }) }
}

test('late filtered list responses cannot replace the latest queue', async () => {
  const resolves = []
  const { p } = setup({ listLookReviews: () => new Promise(resolve => resolves.push(resolve)) })
  const first = p.load(1); p.state.value = 'rejected'; const second = p.load(1)
  resolves[1]({ data: { items: [{ id: 2 }], page: 1, hasMore: false } }); await second
  resolves[0]({ data: { items: [{ id: 1 }], page: 1, hasMore: true } }); await first
  assert.equal(p.items.value[0].id, 2)
})

test('closing during private media download cancels it and ignores its late bytes', async () => {
  let resolveMedia, signal, requestedId
  const { p, close, created } = setup({ getLookReviewMedia: (id, _, s) => {
    requestedId = id; signal = s; return new Promise(resolve => { resolveMedia = resolve })
  } })
  const pending = p.openDetail(review); await new Promise(resolve => setImmediate(resolve))
  assert.equal(requestedId, 'uuid-media-1')
  close(); assert.equal(signal.aborted, true)
  resolveMedia(new Blob(['late'])); await pending
  assert.equal(created.length, 0); assert.equal(p.current.value, null); assert.equal(p.imageUrl.value, '')
})

test('private preview URLs are revoked when selecting another item and on unmount', async () => {
  const { p, created, revoked, unmount } = setup()
  await p.openDetail(review); assert.equal(p.imageUrl.value, created[0].url)
  await p.openDetail({ ...review, id: 2 }); assert.deepEqual(revoked, [created[0].url])
  unmount(); assert.deepEqual(revoked, created.map(item => item.url))
})

test('list loads private thumbnails only and releases them on reload', async () => {
  const calls = []
  const { p, created, revoked } = setup({
    listLookReviews: async () => ({ data: { items: [{ ...review, media_type: 'video' }], page: 1, hasMore: false } }),
    getLookReviewMedia: async (id, thumbnail) => { calls.push({ id, thumbnail }); return new Blob(['cover']) },
  })
  await p.load(); await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(calls, [{ id: review.media_id, thumbnail: true }])
  assert.equal(p.thumbnails.value[1].url, created[0].url)
  p.type.value = 'comments'; await p.load()
  assert.deepEqual(revoked, [created[0].url]); assert.equal(calls.length, 1)
})

test('late thumbnail downloads cannot populate a new list', async () => {
  let resolveMedia, signal
  const { p, created } = setup({
    listLookReviews: async () => ({ data: { items: [review], page: 1, hasMore: false } }),
    getLookReviewMedia: (_, __, s) => { signal = s; return new Promise(resolve => { resolveMedia = resolve }) },
  })
  await p.load(); p.type.value = 'comments'; await p.load()
  assert.equal(signal.aborted, true)
  resolveMedia(new Blob(['late'])); await new Promise(resolve => setImmediate(resolve))
  assert.equal(created.length, 0); assert.equal(Object.keys(p.thumbnails.value).length, 0)
})

test('publisher and app filters survive archive refresh and can be cleared', async () => {
  const requests = []
  const { p } = setup({ listLookReviews: async (...args) => { requests.push(args); return { data: { items: [], hasMore: false, page: args[2] } } } })
  p.publisherId.value = 42; p.appId.value = 101
  await p.load()
  assert.deepEqual(requests[0], ['posts', 'archived', 1, 'all', 42, 101])
  p.type.value = 'comments'; await p.load(2)
  assert.deepEqual(requests[1], ['comments', 'archived', 2, 'all', 42, 101])
  p.publisherId.value = undefined; p.appId.value = undefined; await p.load(1)
  assert.deepEqual(requests[2], ['comments', 'archived', 1, 'all', undefined, undefined])
})


test('dashboard comments link initializes the archived comments', async () => {
  const calls = []
  const { p } = setup({ useRoute: () => ({ query: { type: 'comments', state: 'archived' } }), listLookReviews: async (...args) => { calls.push(args); return { data: { items: [], hasMore: false, page: 1 } } } })
  await p.load()
  assert.deepEqual(calls, [['comments', 'archived', 1, 'all', undefined, undefined]])
})
