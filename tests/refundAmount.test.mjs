import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatRefundAmount } from '../src/components/orders/refundAmount.mjs'
test('refund confirmation uses currency minor units', () => {
  assert.match(formatRefundAmount('1188', 'USD'), /11\.88/)
  assert.match(formatRefundAmount('1188', 'JPY'), /1,188/)
  assert.match(formatRefundAmount('1188', 'KRW'), /1,188/)
  assert.equal(formatRefundAmount(undefined, 'USD'), '—')
})
