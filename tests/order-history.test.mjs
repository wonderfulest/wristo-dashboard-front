import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/views/orders/historyFilters.ts', import.meta.url), 'utf8')
const js = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 })
const { presets, readFilters, historyQuery } = await import('data:text/javascript,' + encodeURIComponent(js))

test('history opens on production non-subscriptions and supports independent presets', () => {
  const f = readFilters({ email: 'buyer@example.com' })
  assert.deepEqual([f.environment, f.orderType, f.status], ['production', 'regular', ''])
  for (const [, environment, orderType, status] of presets) {
    const dto = historyQuery({ ...f, environment, orderType, status }, 1)
    assert.equal(dto.email, f.email)
    assert.equal(dto.environment, environment)
    assert.equal(dto.orderType, orderType)
    assert.equal(dto.status, Number(status) || undefined)
  }
})

test('URL filters preserve zero, false, and inclusive date endpoints', () => {
  const f = readFilters({ minAmount: '0', zeroAmount: 'false', startDate: '2026-12-01',
    endDate: '2026-12-31', countryCode: 'pl', orderNo: ' tx ', appId: '123' })
  const dto = historyQuery(f, 2)
  assert.equal(dto.minAmount, 0)
  assert.equal(dto.zeroAmount, false)
  assert.equal(dto.countryCode, 'PL')
  assert.equal(dto.orderNo, 'tx')
  const url = Object.fromEntries(Object.entries(dto).filter(([,v]) => v != null).map(([k,v]) => [k,String(v)]))
  assert.deepEqual(historyQuery(readFilters(url), 2), dto)
  assert.equal(historyQuery({ ...f, zeroAmount: undefined, origin: undefined }, 1).zeroAmount, undefined)
})
