import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import vm from 'node:vm'

const js = ts.transpile(readFileSync(new URL('../src/api/productPayment.ts', import.meta.url), 'utf8'),
  { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 })
const original = { version: 0, designVersion: 8, paymentMethod: 'wpay', price: 1.99, trialLasts: 1 }
function setup(put) {
  const exports = {}
  vm.runInNewContext(js, { exports, require: () => ({ default: { put } }) })
  return exports.savePayment
}

test('metadata only leaves billing untouched, updates include both versions', async () => {
  const calls = []
  const save = setup((path, data) => {
    calls.push([path, data])
    return { code: 0, data: { ...original, version: 1, price: data.price } }
  })
  await save('app', original, { ...original })
  assert.equal(calls.length, 0)
  const updated = await save('app', original, { ...original, price: 0.99 })
  assert.equal(updated.version, 1)
  assert.equal(calls[0][0], '/dsn/design/app/payment')
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][1])), {
    price: 0.99, paymentMethod: 'wpay', trialLasts: 1, expectedVersion: 0, expectedDesignVersion: 8,
  })
})

test('invalid trials and prices do not write, stale changes are never retried', async () => {
  let writes = 0
  const save = setup(() => { writes++; return { code: 409, msg: 'conflict' } })
  for (const change of [{ price: 2.39 }, { paymentMethod: 'garmin' }, { trialLasts: 721 }]) {
    await assert.rejects(save('app', original, { ...original, ...change }))
  }
  assert.equal(writes, 0)
  await assert.rejects(save('app', original, { ...original, price: 1.49 }), /conflict/)
  assert.equal(writes, 1)
})
