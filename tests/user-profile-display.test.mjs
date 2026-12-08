import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loginRecency, purchaseAmount } from '../src/views/marketing/components/userProfileDisplay.mjs'

test('login recency distinguishes missing, invalid, future and known times', () => {
  const now = Date.parse('2026-12-08T08:00:00Z')
  assert.equal(loginRecency(null, now), '暂无登录记录')
  assert.equal(loginRecency('invalid', now), '暂无有效登录时间')
  assert.equal(loginRecency('2026-12-09T08:00:00Z', now), '暂无有效登录时间')
  assert.equal(loginRecency('2026-12-08T01:00:00Z', now), '最近 24 小时内登录')
  assert.equal(loginRecency('2026-12-01T08:00:00Z', now), '7 天未登录')
})

test('purchase amount preserves zero and missing currency instead of inventing USD', () => {
  assert.equal(purchaseAmount(null, 'USD'), '暂无金额')
  assert.equal(purchaseAmount(0, 'CNY'), 'CNY 0.00')
  assert.equal(purchaseAmount(399, 'GBP'), 'GBP 3.99')
  assert.equal(purchaseAmount(100, null), '币种未记录 1.00')
})
