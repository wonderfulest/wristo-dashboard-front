import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import * as vue from 'vue'

const source = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
const script = source('views/merchant/MerchantPayouts.vue').match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
function run(code, modules, expose = '') {
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  })
  return new Function('require', 'exports', outputText + '\nreturn ' + (expose || 'exports'))(name => modules[name], {})
}
const row = (id = 7, key = 'pout-current') => ({
  id: 300 + id, userId: id, payoutStatus: 'settled', currencyCode: 'USD', paddlePayoutId: key,
  nextPayoutAmount: 125.24, user: { id, username: 'Merchant ' + id }
})
const page = (...list) => ({ code: 0, data: { total: list.length, list } })
function setup({ get = async () => page(row()), confirm, write } = {}) {
  const messages = [], sent = [], dialogs = []
  let dispose
  const api = run(source('api/payout.ts'), {
    '@/config/axios': { default: { post(url, body) {
      if (url.includes('/page?')) return get(body)
      sent.push([url, body])
      return write ? write(body) : Promise.resolve({ code: 0, data: true })
    } } }
  })
  const vm = run(script, {
    vue: { ...vue, onMounted() {}, onBeforeUnmount(callback) { dispose = callback } },
    'element-plus': {
      ElMessage: { warning: s => messages.push(s), error: s => messages.push(s), success: s => messages.push(s) },
      ElMessageBox: { confirm: (...args) => { dialogs.push(args); return confirm?.() || Promise.resolve() } },
    },
    '@/api/payout': api,
  }, '{ fetchData, rows, total, query, loading, handleUserChange, canPay, handlePay, payLoadingId }')
  return { ...vm, sent, messages, dialogs, unmount: () => dispose?.() }
}

test('changing the merchant snapshots each request and suppresses the previous result', async () => {
  const calls = [], slow = Promise.withResolvers()
  const vm = setup({ get: dto => { calls.push(dto); return dto.userId ? page(row(dto.userId)) : slow.promise } })
  const old = vm.fetchData()
  vm.handleUserChange(42)
  await Promise.resolve()
  slow.resolve(page(row(7)))
  await old
  assert.equal(calls[0].userId, undefined)
  assert.equal(calls[1].userId, 42)
  assert.deepEqual(vm.rows.value.map(r => r.userId), [42])
  assert.equal(vm.loading.value, false)
})

test('a failed query cannot leave the previous merchant payable', async () => {
  let count = 0
  const vm = setup({ get: async () => ++count === 1 ? page(row()) : { code: 1, msg: 'unavailable' } })
  await vm.fetchData()
  await vm.fetchData()
  assert.deepEqual(vm.rows.value, [])
  assert.equal(vm.total.value, 0)
})

test('confirmation is tied to the displayed cycle, currency, amount and merchant', async () => {
  const vm = setup()
  await vm.fetchData()
  await vm.handlePay(vm.rows.value[0])
  assert.deepEqual(vm.sent, [['/admin/payout/handle-payout-paid/7', {
    paddlePayoutId: 'pout-current', currencyCode: 'USD', nextPayoutAmount: 125.24
  }]])
  const message = vm.dialogs[0][0]
  for (const text of ['125.24', 'USD', 'pout-current', 'Merchant 7', '转账']) assert.ok(message.includes(text))
  assert.ok(!vm.messages.includes('打款成功'))
})

test('incomplete or invalid rows cannot be recorded as paid', () => {
  const vm = setup()
  for (const patch of [{ nextPayoutAmount: 0 }, { nextPayoutAmount: null }, { nextPayoutAmount: -2 },
    { payoutStatus: 'paid' }, { paddlePayoutId: '' }, { currencyCode: null }, { userId: 0 }]) {
    assert.equal(vm.canPay({ ...row(), ...patch }), false)
  }
})

test('double click while confirming or submitting produces only one write', async () => {
  const confirm = Promise.withResolvers(), write = Promise.withResolvers()
  const vm = setup({ confirm: () => confirm.promise, write: () => write.promise })
  await vm.fetchData()
  const current = vm.rows.value[0]
  const first = vm.handlePay(current)
  const second = vm.handlePay(current)
  confirm.resolve()
  await Promise.resolve()
  const third = vm.handlePay(current)
  write.resolve({ code: 0, data: true })
  await Promise.all([first, second, third])
  assert.equal(vm.dialogs.length, 1)
  assert.equal(vm.sent.length, 1)
  assert.equal(vm.payLoadingId.value, null)
})

test('reloading the list or leaving while the dialog is open cancels the old confirmation', async () => {
  for (const leave of [false, true]) {
    const confirm = Promise.withResolvers()
    const vm = setup({ confirm: () => confirm.promise })
    await vm.fetchData()
    const pending = vm.handlePay(vm.rows.value[0])
    if (leave) vm.unmount()
    else await vm.fetchData()
    confirm.resolve()
    await pending
    assert.equal(vm.sent.length, 0)
  }
})

test('an uncertain write is never retried and the page reloads the authoritative state', async () => {
  let requests = 0
  const vm = setup({
    get: async () => ++requests === 1 ? page(row()) : page({ ...row(), payoutStatus: 'paid' }),
    write: async () => { throw new Error('connection lost') }
  })
  await vm.fetchData()
  await vm.handlePay(vm.rows.value[0])
  assert.equal(vm.sent.length, 1)
  assert.equal(vm.rows.value[0].payoutStatus, 'paid')
  assert.equal(vm.payLoadingId.value, null)
})
