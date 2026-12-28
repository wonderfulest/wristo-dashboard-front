import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const moduleUrl = (path, imports = {}) => {
  let source = fs.readFileSync(new URL('../src/' + path + '.ts', import.meta.url), 'utf8')
  for (const [key, url] of Object.entries(imports)) source = source.replaceAll("'" + key + "'", "'" + url + "'")
  const code = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText
  return 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
}
const base = 'components/dashboard/revenue/'
const format = moduleUrl(base + 'format')
const { csv, duration, money, percent, poolLink, poolStatus, ratio, shiftDay, sortRows, validRange, yesterday } =
  await import(format)
const { makeSheet, tabs } = await import(
  moduleUrl(base + 'sheets', {
    './format': format,
    '@/utils/country': moduleUrl('utils/country'),
  })
)

test('收入区间按上海午夜切换，接受 180 天和真实的闰日', () => {
  assert.equal(yesterday(Date.parse('2026-12-27T15:59:59Z')), '2026-12-26')
  assert.equal(yesterday(Date.parse('2026-12-27T16:00:00Z')), '2026-12-27')
  assert.equal(shiftDay('2024-03-01', -1), '2024-02-29')
  const end = '2026-12-27'
  assert.ok(validRange(shiftDay(end, -179), end, end))
  for (const args of [
    [shiftDay(end, -180), end],
    [end, '2026-12-28'],
    ['2026-02-29', '2026-03-01'],
    ['', end],
    [end, 'bad'],
    [end, '2026-12-01'],
  ]) {
    assert.equal(validRange(...args, end), false)
  }
})

test('无分母与零转化分别呈现，金额由美分转为美元，复购时长保留小数天', () => {
  assert.equal(percent(ratio(0, 0)), '—')
  assert.equal(percent(ratio(0, 50)), '0.00%')
  assert.equal(percent(ratio(18, 124)), '14.52%')
  assert.equal(duration(1679463.272), '19.4 天')
  assert.equal(duration(null), '—')
  assert.equal(money(800612), '$8,006.12')
})

test('推荐中心只预填有效的新候选，去重且不覆盖已发布或草稿内容', () => {
  const items = [
    { appId: 100 },
    { appId: 101, inRelease: true },
    { appId: 102, inDraft: true },
    { appId: 103, inDraft: true, inRelease: true },
  ]
  assert.deepEqual(items.map(poolStatus), ['可新增', '仅已发布', '仅草稿', '已入池'])
  assert.deepEqual(poolLink(items, [100, 101, 102, 103, 100, 12, '100', -1]), {
    path: '/website/home-v2',
    query: { ids: '100' },
  })
  assert.equal(poolLink(items, [101]), null)
  const all = Array.from({ length: 201 }, (_, i) => ({ appId: i + 1 }))
  const ids = all.map((x) => x.appId)
  assert.equal(poolLink(all, ids), null)
  assert.equal(poolLink(all, ids.slice(0, 200)).query.ids.split(',').length, 200)
})

test('金额和比例按原始数值排序，缺失值始终排最后，导出阻止公式执行', () => {
  const rows = [2, null, 100].map((value) => ({ id: String(value), cells: [{ value, text: percent(value) }] }))
  assert.deepEqual(
    sortRows(rows, 0, false).map((x) => x.id),
    ['100', '2', 'null'],
  )
  assert.deepEqual(
    sortRows(rows, 0, true).map((x) => x.id),
    ['2', '100', 'null'],
  )
  assert.deepEqual(
    rows.map((x) => x.id),
    ['2', 'null', '100'],
  )
  const out = csv(
    ['名称', '变化'],
    [
      {
        id: 1,
        cells: [
          { value: 'x', text: '  =SUM("1",2)', note: '#1' },
          { value: -0.5, text: '-50%' },
        ],
      },
    ],
  )
  assert.ok(out.startsWith('\uFEFF'))
  assert.ok(out.includes(`"'  =SUM(""1"",2) · #1","-50%"`))
})

const rules = {
  minDimensionDownloads: 100,
  minCandidateDownloads: 50,
  minCandidateSingles: 5,
  minWeakDownloads: 100,
  minViews: 100,
  minMarketOrders: 50,
  minMarketApps: 10,
  highPriceCents: 299,
  minPairSupport: 2,
  minPairBuyers: 3,
  minLift: 2,
  minStyleBase: 10,
  minStyleGain: 5,
  recentSalesDays: 14,
  comparisonDays: 30,
}
const metrics = {
  name: '表盘',
  appId: 800,
  priceCents: 249,
  merchant: 'shop',
  merchantId: 1,
  category: 'Floral',
  downloads: 200,
  singles: 12,
  memberships: 2,
  converted: 14,
  singleRate: 0.06,
  paidRate: 0.07,
  lowerBound: 0.03,
  bound: 0.03,
  sufficient: true,
  leadingAppId: 800,
  leadingAppName: '表盘 A',
  leadingConversions: 7,
  leadingDownloads: 100,
  rateWithoutLeader: 0.05,
  units: 10,
  usdUnits: 9,
  earningsCents: 1234,
  sellingApps: 2,
  recentUnits: 3,
  recentDownloads: 100,
  recentSingles: 10,
  recentQualified: true,
}
const report = {
  from: '2026-09-29',
  to: '2026-12-27',
  cohortFrom: '2026-09-22',
  cohortTo: '2026-12-20',
  previousFrom: '2026-07-01',
  rules,
  summary: {
    ...metrics,
    typedDownloads: 100,
    styledUnits: 9,
    knownDeviceDownloads: 100,
    marketOrders: 120,
    highPriceRate: 0.25,
    averageEarningsCents: 150,
    recentSingleRate: 0.03,
    recentHighPriceRate: 0.2,
    recentAverageEarningsCents: 145,
  },
  recommendations: [metrics],
  lowConversion: [metrics],
  devices: [metrics],
  types: [metrics],
  categories: [metrics],
  developers: [metrics],
  home: {
    available: true,
    canTransfer: true,
    coverage: { days: 1, firstDay: '2026-12-27', lastDay: '2026-12-27' },
    views: 6,
    clicks: 1,
    flagged: 0,
    items: [{ ...metrics, views: 6, clicks: 1, days: 1, memberStarts: 1, wechatViews: 6, iosViews: 0, weak: false }],
  },
  countries: [
    {
      code: 'US',
      orders: 100,
      highPriceOrders: 50,
      distinctApps: 80,
      highPriceRate: 0.5,
      lowerBound: 0.41,
      averagePriceCents: 299,
      averageEarningsCents: 190,
      recentOrders: 55,
      recentHigh: 26,
      test: true,
      recentTest: true,
    },
  ],
  styles: [
    {
      name: '大数字',
      units: 10,
      previousUnits: 3,
      sellingApps: 3,
      growth: 2.3333,
      shareChange: 0.12,
      growing: true,
      priorSellerUnits: 3,
      leadingAppId: 800,
      leadingAppName: '表盘',
      leadingUnits: 6,
      earningsCents: 1530,
    },
  ],
  combinations: [
    {
      firstId: 800,
      secondId: 801,
      firstName: 'A',
      secondName: 'B',
      together: 3,
      recent: 1,
      sameCart: 0,
      firstBuyers: 10,
      secondBuyers: 20,
      lift: 15,
      candidate: true,
    },
  ],
}

test('十个收入报表入口与分类切换完整，跨期与短期的表头和导出列始终对齐', () => {
  assert.equal(new Set(tabs.map((x) => x[0])).size, 10)
  for (const from of [report.from, '2026-11-28', '2026-12-21']) {
    for (const panel of [...tabs.map((x) => x[0]).filter((x) => x !== 'buyers'), 'categories']) {
      const sheet = makeSheet({ ...report, from }, panel)
      assert.equal(sheet.headers.length, sheet.rows[0].cells.length, panel)
      assert.equal(new Set(sheet.headers).size, sheet.headers.length)
      assert.doesNotMatch(sheet.description + sheet.rule + csv(sheet.headers, sheet.rows), /NaN|undefined|Infinity/)
      assert.equal(Boolean(sheet.recentFilter), from === report.from && ['picks', 'markets'].includes(panel))
    }
  }
  assert.equal(makeSheet(report, 'markets').rows[0].cells[1].text, '优先测试')
  const types = makeSheet(report, 'types')
  assert.match(types.description, /去掉贡献最多的单款后为 5.00%/)
  assert.equal(types.rows[0].cells[types.headers.indexOf('去掉头部后')].note, '5 / 100')
  const devices = makeSheet(report, 'devices')
  assert.equal(devices.rows[0].cells[devices.headers.indexOf('去掉头部后')].note, '7 / 100')
  assert.match(makeSheet(report, 'exposure').description, /未达到 100 次/)
  assert.deepEqual(
    makeSheet(report, 'styles')
      .rows[0].cells.slice(7, 9)
      .map((c) => c.text),
    ['70.00%', '60.00%'],
  )
})

test('没有推荐池时不得标为可新增，缺少曝光记录不补零', () => {
  const offline = {
    ...report,
    home: { available: false, canTransfer: false, coverage: null, items: [], views: 0, clicks: 0, flagged: 0 },
  }
  const sheet = makeSheet(offline, 'picks')
  assert.equal(sheet.rows[0].selectable, false)
  assert.equal(sheet.rows[0].cells[1].text, '未核对')
  assert.doesNotMatch(sheet.description, /可新增/)
  assert.match(makeSheet(offline, 'exposure').description, /未接入/)
})

test('付费商品名称含独立的免费字样才提示复核，保留目录标价', () => {
  const lowConversion = ['Free Jellyfish', '免费试用', 'Freedom'].map((name, i) => ({
    ...metrics,
    appId: 800 + i,
    name,
  }))
  const sheet = makeSheet({ ...report, lowConversion }, 'weak')
  assert.match(sheet.description, /2 款名称含免费字样/)
  assert.deepEqual(
    sheet.rows.map((item) => item.cells[2].tone),
    ['warn', 'warn', 'neutral'],
  )
  assert.ok(sheet.rows[0].cells[0].note.includes('$2.49'))
})
