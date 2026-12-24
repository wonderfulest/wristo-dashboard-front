import test from 'node:test'
import assert from 'node:assert/strict'
import {
  latestRequest,
  campaignType, changeCampaignType,
  validateMail,
  scheduledInstant,
} from '../src/utils/marketingWorkflow.ts'
test('preview requests become stale at edit time, before debounce sends the next request', async () => {
  const requests = latestRequest()
  let resolve
  const first = requests.invalidate()
  const pending = new Promise((r) => {
    resolve = r
  })
  requests.invalidate() // edit occurred; second request has not started
  resolve('old html')
  await pending
  assert.equal(requests.current(first), false)
  const next = requests.invalidate()
  assert.equal(requests.current(next), true)
  requests.invalidate() // unmounted
  assert.equal(requests.current(next), false)
})
test('email validation rejects primitive JSON and missing content while preserving valid object', () => {
  for (const variables of ['null', '[]', '5', 'true', '"text"', 'broken'])
    assert.throws(() => validateMail('Subject', '<p>Body</p>', variables))
  assert.throws(() => validateMail('', '<p>Body</p>', '{}'))
  assert.throws(() => validateMail('Subject', ' ', '{}'))
  assert.doesNotThrow(() =>
    validateMail('Subject', '<p>Body</p>', '{"name":"Wristo"}'),
  )
})
test('one-time picker preserves exact instant across timezone boundaries', () => {
  assert.equal(
    scheduledInstant(new Date('2026-12-04T09:30:00+08:00')),
    '2026-12-04T01:30:00.000Z',
  )
  assert.equal(scheduledInstant(null), null)
  assert.throws(() => scheduledInstant(new Date('invalid')))
})

test('campaign editor and preview use activity content without template selection', async () => {
  const { readFile } = await import('node:fs/promises')
  const read = path => readFile(new URL(path, import.meta.url), 'utf8')
  const editor = await read('../src/views/marketing/CampaignWizard.vue')
  assert.doesNotMatch(editor, /chooseTemplate|fetchEmailTemplatePage|form\.templateId|从模板开始/)
  const preview = await read('../src/views/marketing/components/WorkflowMailPreview.vue')
  assert.doesNotMatch(preview, /payload\.templateId|renderDraftPreview/)
  assert.match(preview, /previewWorkflow\(payload\)/)
})
test('creator invitations preserve mail variables and legacy campaigns default to marketing', () => {
  assert.equal(campaignType('{}'), 'MARKETING')
  const raw = changeCampaignType('{"_mailLanguage":"en"}', 'CREATOR_INVITATION')
  assert.equal(campaignType(raw), 'CREATOR_INVITATION')
  assert.equal(JSON.parse(raw)._mailLanguage, 'en')
  assert.equal(campaignType(changeCampaignType(raw, 'MARKETING')), 'MARKETING')
  assert.throws(() => changeCampaignType('broken', 'MARKETING'))
  assert.throws(() => validateMail('a','b','{"_campaignType":"bad"}'))
})

test('failed campaign loads keep edit mode and block saving without an active warning', async () => {
  const { readFile } = await import('node:fs/promises')
  const editor = await readFile(new URL('../src/views/marketing/CampaignWizard.vue', import.meta.url), 'utf8')
  assert.match(editor, /route.params.id \|\| id \? '编辑邮件活动'/)
  assert.match(editor, /locked.value = result.status === 'ACTIVE'/)
  assert.doesNotMatch(editor, /locked.value = true/)
  assert.match(editor, /v-if="loadError"/)
  assert.match(editor, /if \(!ready.value \|\| saving.value \|\| locked.value\)/)
})

test('immediate preflight preserves stored nulls until the form is edited', async () => {
  const { preflightPayload } = await import('../src/utils/marketingWorkflow.ts')
  const stored = { mode: 'IMMEDIATE', sendTime: null, description: null }
  const form = { ...stored, sendTime: '09:00', description: '' }
  const initial = JSON.stringify(form)
  assert.deepEqual(preflightPayload(initial, initial, stored), stored)
  const edited = { ...form, subject: 'Updated' }
  assert.deepEqual(preflightPayload(JSON.stringify(edited), initial, stored), edited)
  assert.deepEqual(preflightPayload(initial, initial), form)
})
