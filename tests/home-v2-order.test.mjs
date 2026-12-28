import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../src/views/website/DailyHomeCenter.vue', import.meta.url), 'utf8')
const code = ts.transpileModule(source.slice(source.indexOf('function setRow('), source.indexOf('async function specify(')), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText

test('banner leads both editable and snapshot previews without changing source order', () => {
  const snippet = source.slice(source.indexOf('const previewRows ='), source.indexOf('const showAuthors ='))
  const render = new Function('computed', 'result', snippet + '\nreturn previewRows')
  const sections = ['newest', 'featured', 'banner'].map(key => ({ key, products: [] }))
  for (const choices of [undefined, { newest: [], featured: [], banner: [] }]) {
    const rows = render(fn => fn(), { value: { sections, choices, titles: { banner: '横幅' } } })
    assert.deepEqual(rows.map(row => row.key), ['banner', 'newest', 'featured'])
    assert.equal(sections[0].key, 'newest')
  }
})

test('single, manual and batch changes keep other slots and skip apps visible elsewhere', () => {
  const row = { key: 'category:sport', products: [1, 2, 3].map(appId => ({ appId })) }
  const iosOrder = {}
  let previews = 0
  const context = {
    currentOrder: { value: iosOrder }, platform: { value: "ios" }, busy: { value: false },
    cards: { value: [...row.products, { appId: 4 }] },
    result: { value: { choices: { [row.key]: [1, 2, 4, 5, 6] } } },
    preview: next => { Object.assign(iosOrder, next); previews++ },
    ElMessage: { warning() {}, info() {} },
  }
  const { setRow, replaceRow } = new Function(...Object.keys(context), code + '\nreturn { setRow, replaceRow }')(...Object.values(context))
  replaceRow(row, 1)
  assert.deepEqual(iosOrder[row.key], [1, 5, 3])
  replaceRow(row, 0, 6)
  assert.deepEqual(iosOrder[row.key], [6, 2, 3])
  replaceRow(row, 0, 4)
  replaceRow(row, 0, 99)
  assert.equal(previews, 2)
  replaceRow(row)
  assert.deepEqual(iosOrder[row.key], [5, 6, 3])
  setRow(row.key, [])
  assert.deepEqual(iosOrder[row.key], [])
  assert.equal(previews, 4)
})

test('wechat changes stay separate and preserve the pool share of each slot', () => {
  const cfg = { value: { iosOrder: { newest: [9] }, wechatOrder: {}, poolPercent: 50 } }
  const platform = { value: 'wechat' }
  const row = { key: 'newest', products: [{appId:1},{appId:2}] }
  const context = { cfg, platform, currentOrder: { value: cfg.value.wechatOrder },
    busy: { value: false }, cards: { value: row.products },
    result: { value: { poolPercent: 50, priority: [1,4], choices: { newest: [1,2,3,4,5] } } },
    preview(next) { Object.assign(cfg.value.wechatOrder, next) }, ElMessage: { warning() {}, info() {} } }
  const replace = new Function(...Object.keys(context), code + '\nreturn replaceRow')(...Object.values(context))
  replace(row)
  assert.deepEqual(cfg.value.wechatOrder.newest, [4,3])
  assert.deepEqual(cfg.value.iosOrder.newest, [9])
  replace(row, 1, 4)
  assert.deepEqual(cfg.value.wechatOrder.newest, [4,3])
})

test('daily home is first and leaving saves, discards, or keeps the editor on failure', async () => {
  assert.match(source, /<el-tabs[^>]*>\s*<el-tab-pane label="首页推荐" name="preview"/)
  assert.match(source, /const tab = ref\('preview'\)/)
  const guard = ts.transpileModule(source.slice(source.indexOf('async function confirmLeave('), source.indexOf('async function reloadDay(')), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  for (const action of ['save', 'close', 'cancel', 'failed']) {
    const state = { removals:{value:[]}, tab:{value:'preview'}, busy:{value:false}, dirty:{value:true}, currentOrder:{value:{newest:[9]}},
      result:{value:{}}, saveDaily: async () => action === 'save',
      ElMessageBox: { confirm: () => ['save','failed'].includes(action) ? Promise.resolve() : Promise.reject(action) } }
    const confirm = new Function(...Object.keys(state), guard + '\nreturn confirmLeave')(...Object.values(state))
    assert.equal(await confirm(), ['save','cancel'].includes(action))
    if (action === 'cancel') assert.deepEqual(state.currentOrder.value, {})
    if (action === 'failed' || action === 'close') assert.deepEqual(state.currentOrder.value.newest,[9])
  }
})

test('removing the last card stages an empty row, supports undo and saves only the selected membership', async () => {
  const logic = ts.transpileModule(source.slice(source.indexOf('function stageRemoval('), source.indexOf('async function saveDaily(')), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  const card = { appId: 7, name: 'Face' }
  const row = { key: 'featured', products: [card] }
  const calls = []
  let failed = false
  const context = {
    cfg: { value: { entries: [{appId:7,pool:'A'}, {appId:7,pool:'B'}, {appId:8,pool:'A'}] } },
    revision: { value: 5 }, currentOrder: { value: {} }, removals: { value: [] }, busy: {value:false},
    platform: {value:'ios'}, device:{value:0}, day:{value:'2026-12-28'}, endpoint:'/home',
    result:{value:{version:4,base:{featured:[7]}}}, run: fn => fn(), data: value => value,
    instance:{async post(url, payload, {params}) {
      calls.push({payload,params})
      if (failed) throw Error('conflict')
      return {version:4,base:payload.base}
    }},
  }
  const { stageRemoval, undoRow, dailyRequest } = new Function(...Object.keys(context),
    logic + '\nreturn {stageRemoval, undoRow, dailyRequest}')(...Object.values(context))
  await stageRemoval(row,card,'A')
  assert.equal(calls[0].params.save,false)
  assert.deepEqual(calls[0].payload.changes,{featured:[]})
  assert.equal("exclude" in JSON.parse(JSON.stringify(calls[0].payload.removals[0])), false)
  assert.equal(context.cfg.value.entries.length,3)
  await undoRow('featured')
  assert.deepEqual(context.removals.value,[])
  await stageRemoval(row,card,'A')
  failed = true
  await assert.rejects(dailyRequest(context.currentOrder.value,true), /conflict/)
  assert.equal(context.cfg.value.entries.length,3)
  assert.equal(context.removals.value.length,1)
  failed = false
  await dailyRequest(context.currentOrder.value,true)
  assert.deepEqual(context.cfg.value.entries,[{appId:7,pool:'B'},{appId:8,pool:'A'}])
  assert.equal(context.revision.value,6)
  assert.deepEqual(context.removals.value,[])
})

test('generate uses the selected scope and published version, refreshes dates and reports shortages', async () => {
  const code = ts.transpileModule(source.slice(source.indexOf('async function readWeek('), source.indexOf('function setRow(')), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  const params = { day: '2026-12-31', platform: 'wechat', device: 7 }
  const calls = []
  const context = {
    run: fn => fn(), endpoint: '/home', scope: () => params, week: { value: { version: 9 } },
    instance: {
      async post(url, body, options) {
        assert.equal(body, null)
        assert.deepEqual(options.params, { ...params, version: 9 })
        calls.push(url)
        return true
      },
      async get(url) { calls.push(url); return { version: 9 } },
    },
    data: x => x, dailyRequest: async (changes, save) => calls.push([changes, save]),
    previewRows: { value: [{ products: [1] }] }, target: () => 2,
    ElMessage: { warning: () => calls.push('short'), success: () => calls.push('full') },
  }
  const generate = new Function(...Object.keys(context), code + '\nreturn generateDay')(...Object.values(context))
  await generate()
  assert.deepEqual(calls, ['/home/generate', '/home/week', [{}, false], 'short'])
  context.previewRows.value[0].products.push(2)
  await generate()
  assert.equal(calls.at(-1), 'full')
})

test('fill a vacancy without changing existing apps or exceeding the WeChat pool limit', () => {
  const row = { key: 'floral', products: [{ appId: 1 }] }
  const context = {
    currentOrder: { value: { other: [2] } }, platform: { value: 'wechat' }, busy: { value: false },
    cards: { value: [...row.products, { appId: 2 }] }, target: () => 2,
    result: { value: { choices: { floral: [1, 2, 3, 4] }, priority: [1, 3], poolPercent: 50 } },
    preview: next => next, ElMessage: { warning() {} },
  }
  const replace = new Function(...Object.keys(context), code + '\nreturn replaceRow')(...Object.values(context))
  assert.equal(replace(row, 1, 3), undefined)
  assert.deepEqual(replace(row, 1), { other: [2], floral: [1, 4] })
  assert.deepEqual(replace(row, 1, 4), { other: [2], floral: [1, 4] })
})

test('application editor links to Studio and only accepts Garmin app pages', () => {
  const editor = source.slice(source.indexOf('<img class="portrait"'), source.indexOf('<el-image v-if="editing.card'))
  assert.ok(editor.includes('https://studio.wristo.io/faces/${editing.card.appId}?section=listing'))
  assert.ok(editor.includes(':href="storeLink"'))
  assert.equal(editor.match(/target="_blank" rel="noopener noreferrer"/g)?.length, 2)
  const helper = ts.transpileModule(source.slice(source.indexOf('function connectIqLink('), source.indexOf('const storeLink =')), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText
  const link = new Function(helper + '\nreturn connectIqLink')()
  for (const url of ['https://apps.garmin.com/apps/abc-123', 'https://apps.garmin.cn/zh-CN/apps/abc/?lang=zh'])
    assert.equal(link(url), url)
  for (const url of [undefined, 'invalid', 'https://apps.garmin.com/', 'https://apps.garmin.com.example.org/apps/a', 'javascript:alert(1)'])
    assert.equal(link(url), '')
})

test('fill all gaps once, respecting pending removals, shared candidates and pool limits', async () => {
  const rows = [{ key: 'a', products: [{appId:1}] }, { key: 'b', products: [] }]
  const calls = []
  const context = {
    result: {value: {editable:true, choices:{a:[1,2,3,4,5,6], b:[3]}, priority:[1,4], poolPercent:50}},
    busy:{value:false}, platform:{value:'wechat'}, cards:{value:[{appId:1},{appId:6}]},
    removals:{value:[{appId:2}]}, previewRows:{value:rows}, currentOrder:{value:{other:[6]}},
    target:()=>2, run:fn=>fn(), dailyRequest(changes, save) {
      calls.push([changes, save])
      for (const row of rows) row.products = changes[row.key].map(appId=>({appId}))
    },
    ElMessage:{warning:message=>calls.push(message)},
  }
  const fill = new Function(...Object.keys(context), code + '\nreturn fillGaps')(...Object.values(context))
  await fill()
  assert.deepEqual(calls[0], [{other:[6], a:[1,5], b:[3]}, false])
  assert.match(calls[1], /仍缺 1 个/)
})

test('drag previews only the reordered row and keeps other edits', () => {
  const row = {key:'newest', products:[{appId:1},{appId:2}]}
  const context = {result:{value:{editable:true,choices:{newest:[1,2]}}}, busy:{value:false},
    currentOrder:{value:{other:[3]}}, preview:changes=>changes}
  const reorder = new Function(...Object.keys(context), code + '\nreturn reorderRow')(...Object.values(context))
  assert.deepEqual(reorder(row, [...row.products].reverse()), {other:[3], newest:[2,1]})
  assert.equal(reorder(row, row.products), undefined)
  context.result.value.editable = false
  assert.equal(reorder(row, [...row.products].reverse()), undefined)
})

test('partial daily snapshots can be saved without editing, respecting read-only states', () => {
  const logic = source.slice(source.indexOf('const canSaveDaily ='), source.indexOf('const imageOf ='))
  const allowed = (count, editable = true, busy = false, draft = false, dirty = false) =>
    Function('computed', 'busy', 'draftPreview', 'result', 'dirty', 'previewRows', 'target',
      logic + '\nreturn canSaveDaily')(
        fn => fn(), {value:busy}, {value:draft}, {value:{editable}}, {value:dirty},
        {value:[{key:'category:cartoon', products:Array(count)}]}, () => 10)
  assert.equal(allowed(0), true)
  assert.equal(allowed(8), true)
  assert.equal(allowed(10), false)
  assert.equal(allowed(10,true,false,false,true), true)
  assert.equal(allowed(0,false), false)
  assert.equal(allowed(8,true,true), false)
  assert.equal(allowed(8,true,false,true), false)
})
