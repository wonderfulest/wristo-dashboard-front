import test from 'node:test'
import assert from 'node:assert/strict'
import { campaignPlanPayload } from '../src/utils/campaignPlan.ts'
const base = { name: ' 每周精选 ', segmentId: 12, emailTemplateId: 3, variables: '{"title":"精选"}', productIds: [123, 123, 456], frequency: 'WEEKLY', dayOfPeriod: 7, sendTime: '09:30', timeZone: 'Asia/Shanghai', enabled: true }
test('计划保留自动发送状态并去重应用、规范变量', () => {
  const payload = campaignPlanPayload(base)
  assert.equal(payload.name, '每周精选')
  assert.deepEqual(payload.productIds, [123, 456])
  assert.equal(payload.enabled, true)
  assert.equal(campaignPlanPayload({ ...base, enabled: false }).enabled, false)
})
test('拒绝无效周期日期，支持月底安全边界', () => {
  for (const dayOfPeriod of [0, 8, 1.5]) assert.throws(() => campaignPlanPayload({ ...base, dayOfPeriod }))
  assert.equal(campaignPlanPayload({ ...base, frequency: 'MONTHLY', dayOfPeriod: 28 }).dayOfPeriod, 28)
  assert.throws(() => campaignPlanPayload({ ...base, frequency: 'MONTHLY', dayOfPeriod: 29 }))
})
test('无效时间、时区与非对象变量不可保存', () => {
  for (const sendTime of ['24:00', '12:60', '', '9:00']) assert.throws(() => campaignPlanPayload({ ...base, sendTime }))
  for (const timeZone of ['', 'invalid/zone']) assert.throws(() => campaignPlanPayload({ ...base, timeZone }))
  for (const variables of ['null', '[]', '42', 'bad']) assert.throws(() => campaignPlanPayload({ ...base, variables }))
})
