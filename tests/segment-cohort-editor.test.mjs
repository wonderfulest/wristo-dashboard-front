import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { parse, compileScript } from '@vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'

function setup(ruleExpr) {
  const { descriptor } = parse(readFileSync(new URL('../src/views/marketing/components/SegmentEditorDialog.vue', import.meta.url), 'utf8'))
  const script = compileScript(descriptor, { id: 'cohort-test' }).content
  const { outputText } = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const exports = {}, events = []
  vm.runInNewContext(outputText, { exports, require: name => name === 'vue' ? vue : { getUserProfileColumns: async () => ({ data: [] }) } })
  const props = vue.reactive({ visible: true, isEdit: true, pending: false, initial: { id: 10, name: 'seed', ruleExpr, status: 1 } })
  const state = exports.default.setup(props, { expose() {}, emit: (...args) => events.push(args) })
  return { props, state, events }
}

test('editing a seed name preserves the exact snapshot including IDs above JS safe integer', async () => {
  const original = '{"logic":"and","conditions":[],"fixedUserIds":[9007199254740993],"fixedEmails":["a@example.com"],"seedSampleSize":1000,"marketingEmail":true}'
  const { state, events } = setup(original)
  assert.equal(state.cohortLocked.value, true)
  state.form.value.name = 'renamed seed'
  await state.handleConfirm()
  const sent = events.find(([name]) => name === 'submit')[1].update
  assert.equal(sent.name, 'renamed seed')
  assert.equal(sent.ruleExpr, original)
})

test('main group retains its exclusion and changing to an ordinary group clears cohort state', async () => {
  const original = '{"logic":"and","conditions":[],"excludeSeedSegmentId":10,"deduplicateEmail":true}'
  const { state, props, events } = setup(original)
  await state.handleConfirm()
  assert.equal(events.find(([name]) => name === 'submit')[1].update.ruleExpr, original)
  props.initial = { id: 12, name: 'ordinary', ruleExpr: '{"logic":"and","conditions":[{"field":"country","op":"=","value":"US"}]}', status: 1 }
  await vue.nextTick()
  assert.equal(state.cohortLocked.value, false)
  assert.equal(JSON.parse(state.generatedRuleJson.value).excludeSeedSegmentId, undefined)
})

test('ordinary rule edits retain eligibility flags and explicit domain exclusions', () => {
  const { state } = setup('{"logic":"and","conditions":[],"knownOverseas":true,"marketingEmail":true,"excludedEmailDomains":["qq.com"]}')
  state.ruleBuilder.value.conditions = [{ field: 'country', op: '!=', value: 'CN' }]
  const result = JSON.parse(state.generatedRuleJson.value)
  assert.equal(result.knownOverseas, true)
  assert.equal(result.marketingEmail, true)
  assert.deepEqual(result.excludedEmailDomains, ['qq.com'])
  assert.equal(result.conditions[0].value, 'CN')
})
