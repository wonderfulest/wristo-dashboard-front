import type { RevenueDimension, RevenueInsights, Opportunity } from '@/types/revenue-insights'
import { formatCountry } from '@/utils/country'
import { change, count, isNew, money, percent, poolStatus, ratio, shiftDay } from './format'
import type { Cell, Row, Sheet } from './format'

export const tabs = [
  ['picks', '首页选品'],
  ['weak', '转化诊断'],
  ['exposure', '首页曝光'],
  ['types', '类型与分类'],
  ['devices', '设备'],
  ['markets', '国家与定价'],
  ['buyers', '会员与复购'],
  ['pairs', '组合销售'],
  ['styles', '风格趋势'],
  ['developers', '开发者'],
] as const
export type Panel = (typeof tabs)[number][0]
export type TablePanel = Exclude<Panel, 'buyers'> | 'categories'

const label = (text: string, note?: string): Cell => ({ value: text, text, note })
const number = (value: number, note?: string): Cell => ({ value, text: count(value), note })
const usd = (value: number | null): Cell => ({ value, text: money(value) })
const pct = (value: number | null, scale = 0): Cell => ({
  value,
  text: percent(value),
  meter: scale > 0 && value != null ? Math.min(100, (100 * value) / scale) : undefined,
})
const badge = (text: string, tone: Cell['tone'] = 'neutral'): Cell => ({ value: text, text, tone })

const freeInTitle = (item: Opportunity) => item.priceCents > 0 && /\bfree\b|免费/i.test(item.name)

function opportunity(item: Opportunity, weak: boolean, available: boolean, compare: boolean, scale: number): Row {
  const fresh = available && isNew(item)
  const context = `#${item.appId} · ${item.merchant} · ${item.category} · ${money(item.priceCents)}`
  const cells = [
    label(item.name, context),
    weak ? pct(item.paidRate) : badge(available ? poolStatus(item) : '未核对', fresh ? 'good' : 'neutral'),
    ...(weak ? [freeInTitle(item) ? badge('核对免费字样', 'warn') : badge('检查试用与支付')] : []),
    number(item.downloads),
    number(item.singles),
    pct(item.singleRate, scale),
    pct(item.bound),
    ...(compare
      ? [
          {
            ...pct(ratio(item.recentSingles, item.recentDownloads)),
            note: `${!weak && item.recentQualified ? '达标 · ' : ''}${count(item.recentSingles)} / ${count(item.recentDownloads)}`,
            tone: !weak && item.recentQualified ? ('good' as const) : undefined,
          },
        ]
      : []),
    number(item.memberships),
    number(item.units),
    number(item.recentUnits),
    usd(item.earningsCents),
  ]
  return { id: item.appId, flag: fresh, recent: item.recentQualified, selectable: !weak && fresh, cells }
}

const sensitivity = (d: RevenueDimension, device: boolean): Cell[] => {
  const all = device ? d.converted : d.singles
  if (d.leadingAppId == null) return [pct(null), label('—')]
  return [
    {
      ...pct(d.rateWithoutLeader),
      note: `${count(all - d.leadingConversions)} / ${count(d.downloads - d.leadingDownloads)}`,
    },
    label(
      d.leadingAppName || `#${d.leadingAppId}`,
      `#${d.leadingAppId} · ${count(d.leadingConversions)} 次，占 ${percent(ratio(d.leadingConversions, all))}`,
    ),
  ]
}
const sensitivityRule =
  '对可排名行，将 7 日转化次数最多的单款及其全部首次下载从分子、分母同时扣除。并列取 App ID 最小的一款。该项用于判断单款影响，需注意剩余样本量。'

function dimensionRow(d: RevenueDimension, device: boolean, scale: number): Row {
  const rate = device ? d.paidRate : d.singleRate
  const cells = [label(d.name), number(d.downloads), number(d.singles), number(d.memberships)]
  if (device) cells.push(number(d.converted))
  cells.push(pct(rate, d.sufficient ? scale : 0), pct(d.lowerBound))
  cells.push(...sensitivity(d, device))
  if (!device) cells.push(number(d.units), usd(d.earningsCents))
  if (!d.sufficient) cells[0].note = '不参与排名'
  return { id: d.name, flag: d.sufficient, cells }
}

export function makeSheet(report: RevenueInsights, panel: TablePanel): Sheet {
  const { summary: s, rules: r } = report
  const compare = report.from <= shiftDay(report.to, -r.comparisonDays)
  const recent = `近 ${r.comparisonDays} 天`
  const period = `${report.cohortFrom} 至 ${report.cohortTo} 的首次下载，逐次观察 7 天。`
  const note = '限当前付费表盘，按表盘和下载标识去重，排除测试。只认同一表盘、同一下载标识在 7 天内的成交。'
  const confidence = '采用 95% Wilson 区间，样本越少，排名越保守。横条按本表可排名的最高值缩放。'
  switch (panel) {
    case 'picks':
    case 'weak': {
      const weak = panel === 'weak'
      const list = weak ? report.lowConversion : report.recommendations
      const fresh = list.filter(isNew)
      const titleChecks = weak ? list.filter(freeInTitle).length : 0
      const scale = Math.max(0, ...list.map((x) => x.singleRate ?? 0))
      const status = report.home.available
        ? `${fresh.length} 款可新增` +
          (compare ? `，其中 ${fresh.filter((x) => x.recentQualified).length} 款在${recent}也达标` : '')
        : '尚未核对入池状态'
      const interval = Math.min(r.recentSalesDays, 1 + (Date.parse(report.to) - Date.parse(report.from)) / 86400000)
      return {
        title: weak ? '下载多，成交偏低' : '推荐池候选',
        description: weak
          ? `${list.length} 款需复核。` +
            (titleChecks ? `其中 ${titleChecks} 款名称含免费字样，建议核对试用说明。` : '') +
            (compare ? `按${recent}首次下载量排序。` : '') +
            `全站单买率 ${percent(s.singleRate)}，总付费率 ${percent(s.paidRate)}。`
          : `${list.length} 款通过筛选，${status}。按 7 日单买率下限排序，全站单买率 ${percent(s.singleRate)}。`,
        rule:
          period +
          note +
          (weak
            ? `至少 ${r.minWeakDownloads} 次首次下载，单买率和总付费率的上限均低于全站对应均值。名称中含独立的 Free 或“免费”仅提示人工核对，不能据此认定原因。`
            : `至少 ${r.minCandidateDownloads} 次首次下载、${r.minCandidateSingles} 次单买，单买率下限高于全站，且所选期末最近 ${interval} 天内有单买。通过当前首页初筛${report.home.available ? '，排除草稿或发布版中暂停、禁推的商品。' : '，当前无推荐池配置，无法核对禁推或入池状态。'}`) +
          (compare
            ? `${recent}取首下载期最后 ${r.comparisonDays} 天，全站单买率 ${percent(s.recentSingleRate)}。${weak ? '' : '绿色表示按相同门槛再次达标。'}两段时间有重叠。`
            : '') +
          confidence +
          '名称下方显示当前目录标价。成交件数与美元收益按所选销售期统计。',
        headers: [
          '表盘',
          weak ? '总付费率' : '池状态',
          ...(weak ? ['优先核对'] : []),
          '首下载',
          '7 日单买',
          '单买率',
          weak ? '单买率上限' : '单买率下限',
          ...(compare ? [recent + '单买率'] : []),
          '7 日会员',
          '单买件数',
          `近 ${interval} 天件数`,
          '美元收益',
        ],
        rows: list.map((item) => opportunity(item, weak, report.home.available, compare, scale)),
        filter: weak || !report.home.available ? undefined : '只看可新增',
        recentFilter: !weak && compare ? recent + '也达标' : undefined,
        empty: weak ? '本期没有同时低于两条基准的表盘' : '暂无符合样本量、转化和近期成交要求的候选',
      }
    }
    case 'types':
    case 'categories':
    case 'devices': {
      const device = panel === 'devices'
      const list = report[panel]
      const scale = Math.max(
        0,
        ...list.filter((x) => x.sufficient).map((x) => (device ? x.paidRate : x.singleRate) ?? 0),
      )
      const top = list.find((item) => item.sufficient)
      const metric = device ? '总付费率' : '单买率'
      const extra = device
        ? `型号识别率 ${percent(ratio(s.knownDeviceDownloads, s.downloads))}。`
        : panel === 'types'
          ? `明确类型覆盖 ${percent(ratio(s.typedDownloads, s.downloads))} 的首次下载。`
          : '按当前人工主分类或唯一分类归属。'
      const title = device ? '设备付费表现' : panel === 'types' ? '显示类型转化' : '主分类转化'
      return {
        title,
        description:
          (top
            ? `按${metric}下限，${top.name} 排名第一，实测 ${percent(device ? top.paidRate : top.singleRate)}。` +
              (top.rateWithoutLeader != null ? `去掉贡献最多的单款后为 ${percent(top.rateWithoutLeader)}。` : '')
            : '本期合格样本不足。') + extra,
        rule:
          period +
          note +
          `至少 ${r.minDimensionDownloads} 次首次下载且归属明确才参与排名。` +
          (device
            ? '型号来自首次下载，不用购买订单反推。单买与会员按下载标识去重后计算总付费率。'
            : '类型取当前有效标签，冲突或未标注单列。单买率不含会员，单买件数与美元收益按销售期统计。') +
          sensitivityRule +
          confidence,
        headers: [
          device ? '设备型号' : '名称',
          '首下载',
          '7 日单买',
          '7 日会员',
          ...(device ? ['付费次数'] : []),
          metric,
          '区间下限',
          '去掉头部后',
          '转化最多单款',
          ...(!device ? ['单买件数', '美元收益'] : []),
        ],
        rows: list.map((item) => dimensionRow(item, device, scale)),
        filter: '只看可排名',
        empty: '所选时段没有有效样本',
      }
    }
    case 'exposure': {
      const { home: h } = report
      const days = h.coverage?.days ?? 0
      const coverage =
        days === 1 ? h.coverage?.firstDay : days ? `${h.coverage?.firstDay} 至 ${h.coverage?.lastDay}` : ''
      const peak = Math.max(0, ...h.items.map((x) => x.views))
      return {
        title: '首页曝光与同日成交',
        description: h.available
          ? `${coverage} 共 ${days} 天有记录，${count(h.views)} 次曝光、${count(h.clicks)} 次点击，点击率 ${percent(ratio(h.clicks, h.views))}。` +
            (peak < r.minViews
              ? `单款最多 ${count(peak)} 次，未达到 ${r.minViews} 次的判断门槛。`
              : `${h.flagged} 款需复核。`)
          : '当前环境未接入首页曝光统计。',
        rule: `只统计首页 V2 实际上报，按上海日合并设备、平台和版本。付费款累计曝光至少 ${r.minViews} 次，且曝光日的全渠道单买和会员触发均为零，或同时命中「转化诊断」时标记复核。曝光为匿名次数，无法归因到买家。无曝光记录的日期不补零。`,
        headers: ['表盘', '判断', '曝光', '点击', '点击率', '曝光天数', '同日单买', '同日会员', '微信曝光', 'iOS 曝光'],
        rows: h.items.map((item) => ({
          id: item.appId,
          flag: item.weak,
          cells: [
            label(item.name, '#' + item.appId),
            item.weak
              ? badge(item.lowConversion ? '下载后低转化' : '曝光日无成交', 'warn')
              : badge(item.views < r.minViews ? '样本不足' : '观察'),
            number(item.views),
            number(item.clicks),
            pct(ratio(item.clicks, item.views)),
            number(item.days),
            number(item.units),
            number(item.memberStarts),
            number(item.wechatViews),
            number(item.iosViews),
          ],
        })),
        filter: '只看需复核',
        empty: '没有首页曝光记录，无法判断曝光与成交的关系',
      }
    }
    case 'markets': {
      const enough = (x: RevenueInsights['countries'][number]) =>
        x.orders >= r.minMarketOrders && x.distinctApps >= r.minMarketApps
      const scale = Math.max(0, ...report.countries.filter(enough).map((x) => x.highPriceRate))
      const tests = report.countries.filter((x) => x.test)
      return {
        title: '提价实验市场',
        description:
          `${count(s.marketOrders)} 笔可比美元单买中，${money(r.highPriceCents)} 及以上占 ${percent(s.highPriceRate)}，平均每笔收益 ${money(s.averageEarningsCents)}。${tests.length} 个市场达标` +
          (compare ? `，其中 ${tests.filter((x) => x.recentTest).length} 个在${recent}也达标。` : '。'),
        rule:
          `只看国家明确的美元单买，排除购物车、优惠和抵扣。至少 ${r.minMarketOrders} 笔、${r.minMarketApps} 款表盘，高价订单占比的 95% Wilson 下限高于整体，且平均美元收益不低于整体。` +
          (compare
            ? `${recent}为本期最后 ${r.comparisonDays} 天，单独比较该段整体高价占比 ${percent(s.recentHighPriceRate)} 及平均收益 ${money(s.recentAverageEarningsCents)}。`
            : '') +
          '各国商品结构和税费有差异，缺少各国访问分母。仅建议同款对照实验，不能据此推算价格弹性。',
        headers: [
          '市场',
          '判断',
          '可比订单',
          '款数',
          '高价订单',
          '高价占比',
          '区间下限',
          ...(compare ? [recent + '高价占比'] : []),
          '平均小计',
          '平均收益',
        ],
        rows: report.countries.map((m) => ({
          id: m.code,
          flag: m.test,
          recent: m.test && m.recentTest,
          cells: [
            label(formatCountry(m.code)),
            m.test
              ? badge(compare && m.recentTest ? '优先测试' : '适合测试', 'good')
              : badge(enough(m) ? '观察' : '样本不足'),
            number(m.orders),
            number(m.distinctApps),
            number(m.highPriceOrders),
            pct(m.highPriceRate, enough(m) ? scale : 0),
            pct(m.lowerBound),
            ...(compare
              ? [
                  {
                    ...pct(ratio(m.recentHigh, m.recentOrders)),
                    note: `${count(m.recentHigh)} / ${count(m.recentOrders)}`,
                  },
                ]
              : []),
            usd(m.averagePriceCents),
            usd(m.averageEarningsCents),
          ],
        })),
        filter: '只看适合测试',
        recentFilter: compare ? recent + '也达标' : undefined,
        empty: '所选时段没有可比美元单买订单',
      }
    }
    case 'styles':
      return {
        title: '设计风格增长',
        description: `对比 ${report.previousFrom} 至 ${shiftDay(report.from, -1)}。本期 ${percent(ratio(s.styledUnits, s.units))} 的单买商品有风格标签。`,
        rule: `采用当前启用的风格、主题与布局标签。一款可以命中多个标签，各行不可相加。上期至少 ${r.minStyleBase} 件，本期净增至少 ${r.minStyleGain} 件且占全站单买份额上升才标为增长。上期为零时不计算增长率。上期无销量的款式可能是新款，也可能是恢复成交的旧款。头部占比为销量最高单款占本风格本期销量的比例。留意节日和单款带来的波动。`,
        headers: [
          '风格',
          '判断',
          '本期件数',
          '上期件数',
          '增量',
          '增长率',
          '份额变化',
          '上期无销量款占比',
          '头部占比',
          '销量最高单款',
          '成交款数',
          '美元收益',
        ],
        rows: report.styles.map((item) => ({
          id: item.name,
          flag: item.growing,
          cells: [
            label(item.name),
            item.growing ? badge('增长', 'good') : badge(!item.previousUnits ? '上期无销量' : '观察'),
            number(item.units),
            number(item.previousUnits),
            number(item.units - item.previousUnits),
            { value: item.growth, text: change(item.growth) },
            { value: item.shareChange, text: change(item.shareChange, ' 个百分点') },
            pct(ratio(item.units - item.priorSellerUnits, item.units)),
            pct(ratio(item.leadingUnits, item.units)),
            label(
              item.leadingAppName ?? '—',
              item.leadingAppId ? `#${item.leadingAppId} · ${count(item.leadingUnits)} 件` : undefined,
            ),
            number(item.sellingApps),
            usd(item.earningsCents),
          ],
        })),
        filter: '只看增长',
        empty: '两个时段内均没有可匹配风格的单买记录',
      }
    case 'pairs':
      return {
        title: '共同购买的表盘',
        description: `截至 ${report.to} 的历史单买中，${report.combinations.length} 对表盘有至少 ${r.minPairSupport} 名共同买家。同笔购物车另列。`,
        rule: `同一买家同一组合只计一次。提升度 = 共同买家数 × 全部单购买家数 ÷ 两款各自买家数之积。至少 ${r.minPairBuyers} 位共同买家、提升度 ≥ ${r.minLift}，本期有人买齐两款且均经商城初筛，才列入试验。小样本的高提升度容易失真，先测试交叉推荐。`,
        headers: [
          '表盘 A',
          '表盘 B',
          '判断',
          '共同买家',
          '本期买齐',
          '同笔购买',
          'A 买家',
          'B 买家',
          'A 买家中买 B',
          '提升度',
        ],
        rows: report.combinations.map((p) => ({
          id: p.firstId + '-' + p.secondId,
          flag: p.candidate,
          cells: [
            label(p.firstName, '#' + p.firstId),
            label(p.secondName, '#' + p.secondId),
            p.candidate ? badge('小范围试验', 'good') : badge('观察'),
            number(p.together),
            number(p.recent),
            number(p.sameCart),
            number(p.firstBuyers),
            number(p.secondBuyers),
            pct(ratio(p.together, p.firstBuyers)),
            { value: p.lift, text: p.lift.toFixed(2) + '×' },
          ],
        })),
        filter: '只看试验候选',
        empty: '尚无至少两位买家共同购买的组合',
      }
    case 'developers':
      return {
        title: '开发者账号表现',
        description: '按当前商品归属统计，默认按单买美元收益排序。可点击列名比较成交规模和单款效率。',
        rule:
          period +
          '以当前商品开发者账号聚合，账号间不按实际控制人合并。成交款数只计本期有单买的表盘。每款收益按美元收益除以成交款数计算，跨币种覆盖不一，需结合美元结算件数阅读。' +
          `至少 ${r.minDimensionDownloads} 次首次下载才展示头部单款。` +
          sensitivityRule,
        headers: [
          '开发者账号',
          '美元收益',
          '单买件数',
          '美元结算件数',
          '成交款数',
          '每款收益',
          '首下载',
          '7 日单买',
          '单买率',
          '去掉头部后',
          '转化最多单款',
          '7 日会员',
        ],
        rows: report.developers.map((d) => ({
          id: d.merchantId ?? 0,
          cells: [
            label(d.name, '#' + d.merchantId),
            usd(d.earningsCents),
            number(d.units),
            number(d.usdUnits),
            number(d.sellingApps),
            usd(ratio(d.earningsCents, d.sellingApps)),
            number(d.downloads),
            number(d.singles),
            pct(d.singleRate),
            ...sensitivity(d, false),
            number(d.memberships),
          ],
        })),
        empty: '所选时段没有账号数据',
      }
  }
}
