import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../src/views/website/DailyHomeCenter.vue', import.meta.url), 'utf8')
const snippet = (start, end) => source.slice(source.indexOf(start), source.indexOf(end))
const script = ts.transpileModule([
  snippet('const platforms =', 'type Stat ='),
  snippet('function normalizeDraft(', 'function comparable('),
  snippet('function body()', 'const currentOrder ='),
  snippet('const statsQuery =', 'const excluded ='),
].join('\n'), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText

function setup(rows = []) {
  const ref = value => ({ value })
  const computed = getter => ({ get value() { return getter() } })
  return new Function('ref', 'computed', 'parse', 'excluded', 'stats',
    script + '\nreturn {cfg, platforms, switches, draftLabels, normalizeDraft, body, statsPlatform, totalViews, totalClicks, report}')
    (ref, computed, () => [123], ref('123'), ref(rows))
}

test('upgrading a draft keeps existing switches and order and does not opt Android in', () => {
  const { cfg, normalizeDraft, body, switches, platforms, draftLabels } = setup()
  const old = {
    ios: true, wechat: true, percent: 100, builds: ['web', '1.2'], testers: ['ios-id'],
    iosOrder: { featured: [10] }, wechatOrder: { featured: [20] }, devices: [0, 7],
  }
  cfg.value = normalizeDraft(old)
  assert.equal(cfg.value.android, false)
  assert.equal(cfg.value.androidPercent, 0)
  assert.deepEqual(cfg.value.androidBuilds, [])
  assert.deepEqual(cfg.value.androidTesters, [])
  assert.deepEqual(normalizeDraft({ ...old, android: null, androidPercent: null, androidBuilds: null, androidTesters: null }), cfg.value)
  const gate = { android: true, androidPercent: 25, androidBuilds: ['4'], androidTesters: ['install-01'] }
  Object.assign(cfg.value, gate)
  const saved = normalizeDraft(body())
  for (const [key, value] of Object.entries({ ...old, ...gate })) assert.deepEqual(saved[key], value)
  for (const key of Object.keys(gate)) assert.match(draftLabels[key], /Android/)
  assert.equal(switches.android, 'Android')
  assert.match(platforms.ios, /Android/)
  assert.deepEqual(Object.keys(platforms).sort(), ['all', 'ios', 'wechat'])
})

test('validate versionCode and rollout before preview or publish', () => {
  const { cfg, body } = setup()
  for (const value of ['4.0', '04', 'web', '0', '-1', '2147483648']) {
    cfg.value.androidBuilds = [value]
    assert.throws(body, /versionCode/)
  }
  cfg.value.androidBuilds = ['4']
  for (const value of [-1, 101, 1.5, null]) {
    cfg.value.androidPercent = value
    assert.throws(body, /Android/)
  }
  cfg.value.androidPercent = 50
  cfg.value.androidTesters = ['bad!']
  assert.throws(body, /Android/)
  for (const key of ['androidPercent', 'androidBuilds', 'androidTesters']) assert.ok(source.includes('v-model="cfg.' + key + '"'))
})

test('Android report totals and rates do not include iOS traffic for the same app', () => {
  const { statsPlatform, totalViews, totalClicks, report } = setup([
    { appId: 42, platform: 'ios', views: '100', clicks: '5' },
    { appId: 42, platform: 'android', views: '8', clicks: '2' },
  ])
  statsPlatform.value = 'android'
  assert.deepEqual([totalViews.value, totalClicks.value, report.value[0].rate], [8, 2, 25])
  assert.match(snippet('<el-tab-pane label="近七天效果"', '</el-tabs>'), /各平台/)
  assert.match(source, /android: 'Android'/)
})
