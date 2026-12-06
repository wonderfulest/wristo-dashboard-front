import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import { ref, computed, watch, reactive, nextTick } from 'vue'
const settle = async () => { await nextTick(); for (let i = 0; i < 12; i++) await Promise.resolve(); await nextTick() }
function preview() {
  const props = reactive({ design: { name: 'Face', cms: { previewAssetID: 'one' } } })
  const calls = [], revoked = []
  let mount, unmount, intersect, sequence = 0
  class Observer { constructor(cb) { intersect = cb } observe() {} disconnect() {} }
  const context = { ref, computed, watch, defineProps: () => props,
    onMounted: fn => { mount = fn }, onBeforeUnmount: fn => { unmount = fn },
    IntersectionObserver: Observer, window: { IntersectionObserver: Observer }, AbortController,
    URL: { createObjectURL: () => `blob:${++sequence}`, revokeObjectURL: url => revoked.push(url) },
    loadPreviewImage: load => load(), Image: class { async decode() {} },
    getAssetThumbnail: async id => { calls.push(['thumbnail', id]); return new Blob(['thumb']) },
    getAssetPreview: async id => { calls.push(['original', id]); return new Blob(['original']) },
  }
  let source = readFileSync(new URL('../src/views/iwatch/DesignPreview.vue', import.meta.url), 'utf8')
    .split('<script setup lang="ts">')[1].split('</script>')[0].replace(/^import .*\n/gm, '')
  source += '\nglobalThis.preview = { openFull, closeFull, url, fullURL, showFull };'
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context)
  mount()
  return { p: context.preview, props, calls, revoked, enter: () => intersect([{ isIntersecting: true }]), unmount }
}
test('offscreen images wait; visible rows fetch only thumbnails; edits do not reload', async () => {
  const { p, props, calls, enter, unmount } = preview()
  await settle(); assert.deepEqual(calls, [])
  enter(); await settle(); assert.deepEqual(calls, [['thumbnail', 'one']])
  props.design.name = 'Renamed'; props.design.cms.status = 'published'
  await settle(); assert.equal(calls.length, 1)
  await p.openFull(); assert.deepEqual(calls[1], ['original', 'one']); assert.equal(p.showFull.value, true)
  unmount()
})
test('changing the image closes original viewer and releases old object URLs', async () => {
  const { p, props, calls, revoked, enter, unmount } = preview()
  enter(); await settle(); await p.openFull()
  props.design.cms.previewAssetID = 'two'; await settle()
  assert.equal(p.showFull.value, false); assert.equal(p.fullURL.value, '')
  assert.ok(revoked.includes('blob:1')); assert.ok(revoked.includes('blob:2'))
  assert.deepEqual(calls.at(-1), ['thumbnail', 'two'])
  unmount(); assert.ok(revoked.includes('blob:3'))
})
