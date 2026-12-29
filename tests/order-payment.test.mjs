import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/views/orders/orderPayment.ts', import.meta.url), 'utf8')
const js = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 })
const { adSource, orderAmount, taxAmount, paidAmount, shareAmount } = await import('data:text/javascript,' + encodeURIComponent(js))

test('Apple signed prices are in major units and do not change settlement', () => {
  const order = { paymentMethod: 'apple', grandTotal: 0, earnings: 0, currencyCode: 'PLN' }
  assert.equal(paidAmount(order), '—')
  assert.equal(paidAmount({ ...order, paidAmount: 0 }), 'PLN 0.00')
  assert.equal(paidAmount({ ...order, paidAmount: 59.99 }), 'PLN 59.99')
  assert.equal(paidAmount({ ...order, paidAmount: 12.345, currencyCode: 'KWD' }), 'KWD 12.345')
  assert.equal(shareAmount(order), '—')
  assert.equal(paidAmount({ paymentMethod: 'card', currencyCode: 'USD', grandTotal: 1299 }), 'USD 12.99')
})

test('missing attribution is distinct from an Apple negative response', () => {
  const order = { paymentMethod: 'apple' }
  assert.equal(adSource(order), '未知')
  assert.equal(adSource({ ...order, appleAdsAttributed: false }), 'Apple 未归因')
  assert.equal(adSource({ ...order, appleAdsAttributed: true, appleAdsCampaignId: 88 }), 'Apple Ads · 88')
})

test('Apple sandbox amounts always display zero even without currency or with a test price', () => {
  const order = { origin: 'app_store_test', paymentMethod: 'apple', paidAmount: 9.99, earnings: 30, tax: 10 }
  assert.equal(paidAmount(order), '0.00')
  assert.equal(shareAmount(order), '0.00')
  assert.equal(taxAmount(order), '0.00')
  assert.equal(orderAmount(order, null), '0.00')
})
