import test from 'node:test'
import assert from 'node:assert/strict'
import { formatUserManagementTime } from '../src/utils/userManagementTime.ts'

test('registration and UTC login display the same Beijing instant', () => {
  assert.equal(formatUserManagementTime('2026-12-12 03:45:13', 'beijing'), '2026-12-12 03:45:13')
  assert.equal(formatUserManagementTime('2026-12-11 19:45:13'), '2026-12-12 03:45:13')
})
test('explicit offsets, midnight and fractional seconds are respected', () => {
  for (const source of ['beijing', 'utc']) {
    assert.equal(formatUserManagementTime('2026-12-11T16:00:00.000000Z', source), '2026-12-12 00:00:00')
    assert.equal(formatUserManagementTime('2026-12-12T03:45:13+08:00', source), '2026-12-12 03:45:13')
  }
})
test('missing or invalid times do not render invalid dates', () => {
  for (const value of [null, undefined, '', 'bad']) assert.equal(formatUserManagementTime(value), '—')
})

const { userLoginRecency } = await import('../src/utils/userManagementTime.ts')
const now = Date.parse('2026-12-12T04:00:00Z')
const ago = days => new Date(now - days * 86400000).toISOString()
test('login recency uses exclusive buckets with inclusive upper boundaries', () => {
  const boundaries = [[1, '1天内', '3天内'], [3, '3天内', '7天内'], [7, '7天内', '一个月内'], [30, '一个月内', '三个月内'], [90, '三个月内', '三个月以上']]
  assert.equal(userLoginRecency(ago(0), now).label, '1天内')
  for (const [days, within, after] of boundaries) {
    assert.equal(userLoginRecency(ago(days), now).label, within)
    assert.equal(userLoginRecency(ago(days + 1 / 86400000), now).label, after)
  }
  assert.equal(new Set([0, 2, 5, 20, 60, 100].map(days => userLoginRecency(ago(days), now).tone)).size, 6)
})
test('login recency respects UTC and explicit offsets and handles unavailable times', () => {
  for (const value of ['2026-12-11 04:00:00', '2026-12-11T12:00:00+08:00', '2026-12-11T04:00:00Z']) {
    assert.equal(userLoginRecency(value, now).label, '1天内')
  }
  for (const value of [null, undefined, '', ' ']) assert.equal(userLoginRecency(value, now).label, '暂无登录记录')
  for (const value of ['bad', ago(-1)]) assert.equal(userLoginRecency(value, now).label, '暂无有效登录时间')
})
