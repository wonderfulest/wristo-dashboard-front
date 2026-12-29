import test from 'node:test'
import assert from 'node:assert/strict'
import { diagnosticEvents, diagnosticSource } from '../src/views/dashboard/diagnosticEvents.mjs'

test('shows iOS ISO dates and mini-program millisecond events in time order', () => {
  const rows = diagnosticEvents({ sessions: [
    { kind: 'ios', events: [{ at: '2026-11-16T02:00:01Z', name: 'connection', data: { message: 'ACK 20ms' } }] },
    { kind: 'runtime', events: [{ at: Date.parse('2026-11-16T02:00:00Z'), name: 'request_complete' }] }
  ] })
  assert.deepEqual(rows.map(row => row.name), ['request_complete', 'connection'])
  assert.equal(rows[1].time, '2026-11-16 02:00:01.000')
  assert.equal(rows[1].data, '{"message":"ACK 20ms"}')
})
test('ignores invalid timestamps and malformed sessions without losing valid events', () => {
  assert.deepEqual(diagnosticEvents(null), [])
  assert.deepEqual(diagnosticEvents({ sessions: [null, { events: [null, { at: null }, { at: '' }, { at: 'bad' }, { at: 1e30 }] }] }), [])
})

test('report source means session kind, independent of the system the mini-program runs on', () => {
  assert.equal(diagnosticSource('android'), 'Android App')
  assert.equal(diagnosticSource('ios'), 'iOS App')
  for (const value of ['miniapp', 'runtime', undefined]) assert.equal(diagnosticSource(value), '微信小程序')
  const rows = diagnosticEvents({ sessions: [{ kind: 'android', events: [
    { at: '2026-12-30T01:02:03Z', name: 'api.response', data: { message: 'route=purchase http=200' } }
  ] }] })
  assert.equal(rows[0].kind, 'android')
  assert.equal(rows[0].time, '2026-12-30 01:02:03.000')
})
