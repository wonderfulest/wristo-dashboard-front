import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const exports = {}
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/views/iwatch/imageLoader.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports, setTimeout, clearTimeout })
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
test('fast image and failures settle without waiting for a slow sibling', async () => {
  const batch = exports.createImageLoader(100), shown = []
  let finish
  const fast = batch(async () => 'fast').then(x => shown.push(x))
  const slow = batch(() => new Promise(resolve => { finish = resolve })).then(x => shown.push(x))
  const failed = batch(async () => { throw Error('bad image') }).catch(() => shown.push('failed'))
  await wait(15); assert.deepEqual(shown, ['fast', 'failed'])
  finish('slow'); await Promise.all([fast, slow, failed])
  assert.deepEqual(shown, ['fast', 'failed', 'slow'])
})
test('hung image times out and does not hold successful images or later batches', async () => {
  const batch = exports.createImageLoader(20)
  const hung = batch(() => new Promise(() => {})).catch(() => 'timeout')
  const good = batch(async () => 'good')
  await wait(10)
  assert.equal(await batch(async () => 'next'), 'next')
  assert.deepEqual(await Promise.all([hung, good]), ['timeout', 'good'])
})
