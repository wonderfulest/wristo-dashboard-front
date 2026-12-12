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
