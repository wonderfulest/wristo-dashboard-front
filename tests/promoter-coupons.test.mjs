import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import * as vue from 'vue'

const view = readFileSync(new URL('../src/views/ga/PromoterCoupons.vue', import.meta.url), 'utf8')
const script = view.match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1]
const { outputText } = ts.transpileModule(script, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
})
const editor = new Function('require', 'exports', outputText +
  '\nreturn {buildDto, status, load, pageData, openEditDialog, openCreateDialog, editForm, handleSave, editDialogVisible, handleGenerateCode}')
const ok = data => ({ code: 0, data })
const coupon = id => ({ id, promoterId: 7, promoterUserId: 49, couponCode: 'CODE' + id,
  commissionRate: 12, discountType: 'PERCENT', discountValue: 22, usedCount: 6,
  maxUse: 100, description: 'Original', paddleDiscountId: 'local-id', status: 0,
  expireAt: '2030-03-18T00:30:00.000Z' })

function setup(overrides = {}) {
  const writes = []
  const messages = []
  const modules = {
    vue: { ...vue, onMounted() {} },
    'element-plus': { ElMessage: { warning: s => messages.push(s), error: s => messages.push(s), success() {} } },
    '@/api/promoter-coupon': {
      fetchPromoterCouponPage: async () => ok({ pageNum: 1, pageSize: 20, total: 0, pages: 0, list: [] }),
      getPromoterCouponById: async id => ok(coupon(id)),
      createPromoterCoupon: async dto => { writes.push(dto); return ok({}) },
      updatePromoterCoupon: async dto => { writes.push(dto); return ok({}) },
      ...overrides,
    },
  }
  return { ...editor(name => modules[name], {}), writes, messages }
}

test('disabled filtering keeps numeric zero and uses the API order syntax', () => {
  const app = setup()
  app.status.value = 0
  assert.equal(app.buildDto(3).status, 0)
  assert.equal(app.buildDto(3).orderBy, 'id:desc')
  assert.match(view, /label="禁用" :value="0"/)
  assert.doesNotMatch(view, /label="禁用" value="0"/)
})

test('create uses percentage points and distinguishes user id from profile id', async () => {
  const app = setup()
  app.openCreateDialog()
  Object.assign(app.editForm, { couponCode: 'CODE4', promoterUserId: 49, status: 0,
    expireAt: new Date(2030, 2, 18, 8, 30, 0) })
  await Promise.all([app.handleSave(), app.handleSave()])
  assert.equal(app.writes.length, 1)
  const [dto] = app.writes
  assert.equal(dto.commissionRate, 30)
  assert.equal(dto.discountValue, 10)
  assert.equal(dto.status, 0)
  assert.equal(dto.promoterUserId, 49)
  assert.equal(dto.promoterId, undefined)
  assert.equal(dto.expireAt, new Date(2030, 2, 18, 8, 30, 0).toISOString())
})

test('edit sends changed fields and never writes a stale count, rate, discount or provider id', async () => {
  const app = setup()
  await app.openEditDialog(1)
  assert.equal(app.editForm.promoterUserId, 49)
  assert.equal(app.editForm.expireAt.toISOString(), coupon(1).expireAt)
  app.editForm.description = 'Edited'
  await app.handleSave()
  assert.deepEqual(JSON.parse(JSON.stringify(app.writes)), [{ id: 1, description: 'Edited' }])
})

test('clearing an expiry is explicit and an unchanged date is omitted', async () => {
  const app = setup()
  await app.openEditDialog(1)
  app.editForm.expireAt = null
  await app.handleSave()
  assert.equal(app.writes[0].clearExpireAt, true)
  assert.equal(app.writes[0].expireAt, undefined)
})

test('an older detail and code generation cannot overwrite the next draft', async () => {
  const first = Promise.withResolvers()
  const code = Promise.withResolvers()
  const app = setup({ getPromoterCouponById: id => id === 1 ? first.promise : ok(coupon(id)),
    generateCouponCode: () => code.promise })
  const loading = app.openEditDialog(1)
  await app.openEditDialog(2)
  first.resolve(ok(coupon(1)))
  await loading
  assert.equal(app.editForm.id, 2)
  app.openCreateDialog()
  const generating = app.handleGenerateCode()
  await app.openEditDialog(3)
  code.resolve(ok('OLD'))
  await generating
  assert.equal(app.editForm.couponCode, 'CODE3')
})

test('the newest search survives an older failed page', async () => {
  const first = Promise.withResolvers()
  const app = setup({ fetchPromoterCouponPage: query => query.pageNum === 1 ? first.promise :
    ok({ pageNum: 2, pageSize: 20, total: 21, pages: 2, list: [coupon(2)] }) })
  const old = app.load(1)
  await app.load(2)
  first.reject(new Error('stale'))
  await old
  assert.equal(app.pageData.total, 21)
  assert.deepEqual(app.messages, [])
})
