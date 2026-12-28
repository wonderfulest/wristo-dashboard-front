<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { Refresh, TrendCharts, ShoppingBag, User, DataLine } from '@element-plus/icons-vue'
import { getRevenueInsights } from '@/api/revenue-insights'
import type { RevenueInsights } from '@/types/revenue-insights'
import InsightTable from '@/components/dashboard/revenue/InsightTable.vue'
import BuyerJourney from '@/components/dashboard/revenue/BuyerJourney.vue'
import { makeSheet, tabs, type Panel } from '@/components/dashboard/revenue/sheets'
import {
  count,
  money,
  percent,
  poolLink,
  ratio,
  shiftDay,
  validRange,
  yesterday,
} from '@/components/dashboard/revenue/format'

const router = useRouter()
const latest = ref(yesterday())
const from = ref(shiftDay(latest.value, -89))
const to = ref(latest.value)
const presets = [7, 30, 90, 180]
const valid = computed(() => validRange(from.value, to.value, latest.value))
const report = shallowRef<RevenueInsights>()
const revision = ref(0)
const loading = ref(false)
const error = ref('')
const panel = ref<Panel>('picks')
const category = ref(false)
const changed = computed(() => !!report.value && (report.value.from !== from.value || report.value.to !== to.value))
const sheet = computed(() => {
  if (!report.value || panel.value === 'buyers') return null
  return makeSheet(report.value, panel.value === 'types' && category.value ? 'categories' : panel.value)
})
const refreshed = computed(
  () =>
    report.value &&
    new Date(report.value.generatedAt).toLocaleString('zh-CN', {
      timeZone: report.value.timezone,
      hour12: false,
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
)
const highlights = computed(() => {
  if (!report.value) return []
  const { summary: s, period } = report.value
  return [
    {
      name: '单买美元收益',
      value: money(s.earningsCents),
      note: `覆盖 ${count(s.usdUnits)} / ${count(s.units)} 件`,
      icon: TrendCharts,
    },
    {
      name: '单买订单',
      value: count(period.singleOrders),
      note: `本期售出 ${count(s.units)} 件 · 上期 ${count(s.previousUnits)} 件`,
      icon: ShoppingBag,
    },
    { name: '会员订单', value: count(period.memberOrders), note: '含续费，按付款凭据计数', icon: User },
    {
      name: '7 日单买率',
      value: percent(s.singleRate),
      note: `${count(s.singles)} / ${count(s.downloads)} 次首次下载`,
      icon: DataLine,
    },
  ]
})

let request: AbortController | undefined
async function refresh() {
  latest.value = yesterday()
  if (!valid.value) return
  request?.abort()
  const current = new AbortController()
  request = current
  loading.value = true
  error.value = ''
  try {
    const result = await getRevenueInsights(from.value, to.value, current.signal)
    if (!current.signal.aborted) {
      report.value = result
      revision.value++
    }
  } catch {
    if (!current.signal.aborted) error.value = '本次查询未成功，请稍后重试。'
  } finally {
    if (!current.signal.aborted) loading.value = false
  }
}

function preset(days: number) {
  latest.value = yesterday()
  to.value = latest.value
  from.value = shiftDay(to.value, 1 - days)
  void refresh()
}
function prepare(ids: number[]) {
  if (!report.value?.home.canTransfer || changed.value || loading.value || error.value) return
  const link = poolLink(report.value.recommendations, ids)
  if (link) void router.push(link)
}
onMounted(refresh)
onBeforeUnmount(() => request?.abort())
</script>

<template>
  <div class="revenue-page" :aria-busy="loading">
    <header class="masthead">
      <div>
        <h1>收入洞察</h1>
        <p>
          上海时间 · 完整自然日<span v-if="refreshed"> · {{ refreshed }} 更新</span>
        </p>
      </div>
      <div class="range">
        <div class="presets" aria-label="快捷日期">
          <button
            type="button"
            v-for="days in presets"
            :key="days"
            :aria-pressed="to === latest && from === shiftDay(latest, 1 - days)"
            @click="preset(days)"
          >
            {{ days }} 天
          </button>
        </div>
        <form @submit.prevent="refresh">
          <div class="dates">
            <input v-model="from" aria-label="开始日期" type="date" min="2000-01-01" :max="to || latest" required />
            <span>至</span>
            <input v-model="to" aria-label="结束日期" type="date" :max="latest" :min="from" required />
          </div>
          <button type="submit" :disabled="!valid || loading" class="refresh">
            <Refresh />{{ changed ? '查询' : '刷新' }}
          </button>
        </form>
      </div>
    </header>
    <p v-if="!valid" class="notice" role="alert">请选择截至上海时间昨天的 1 至 180 个完整自然日。</p>
    <p v-else-if="changed && !loading && !error" class="notice" role="status">日期已更改，点击查询后更新报表。</p>
    <div v-if="error" class="notice" role="alert">
      {{ error }}<span v-if="report">下方保留上次成功的结果。</span>
      <button type="button" @click="refresh">重试</button>
    </div>
    <div v-if="loading" class="progress" role="status"><span></span>正在汇总订单、首次下载和会员记录…</div>

    <template v-if="report">
      <div class="highlights">
        <article v-for="card in highlights" :key="card.name">
          <div>
            <span>{{ card.name }}</span
            ><component :is="card.icon" />
          </div>
          <strong>{{ card.value }}</strong>
          <p>{{ card.note }}</p>
        </article>
      </div>
      <div class="period">
        <span
          >销售期 <b>{{ report.from }} — {{ report.to }}</b></span
        >
        <span
          >首下载期 <b>{{ report.cohortFrom }} — {{ report.cohortTo }}</b> · 留满 7 天</span
        >
        <span
          >含会员的总付费率 <b>{{ percent(ratio(report.summary.converted, report.summary.downloads)) }}</b></span
        >
      </div>
      <section class="workspace-panel">
        <nav aria-label="收入报表">
          <button v-for="[id, title] in tabs" :key="id" type="button" :aria-pressed="panel === id" @click="panel = id">
            {{ title }}
          </button>
        </nav>
        <div class="body">
          <div v-if="panel === 'types'" class="secondary">
            <button type="button" :aria-pressed="!category" @click="category = false">显示类型</button>
            <button type="button" :aria-pressed="category" @click="category = true">主分类</button>
          </div>
          <BuyerJourney v-if="panel === 'buyers'" :report="report" />
          <InsightTable
            v-else-if="sheet"
            :sheet="sheet"
            :key="sheet.title + revision"
            :prefix="report.from + '_' + report.to"
            :select="panel === 'picks'"
            :transfer="report.home.canTransfer"
            :locked="changed || loading || !!error"
            @prepare="prepare"
          />
        </div>
      </section>
      <footer>
        按订单创建时间统计成功付费，剔除已退款、模拟、赠送与积分兑换。单买件数按商品计，订单数按交易去重。收益采用有正美元结算的单买记录，不混算币种。分类和账号按当前商品目录归属。
      </footer>
    </template>
  </div>
</template>

<style scoped>
.revenue-page {
  max-width: 1500px;
  margin: 0 auto;
  min-width: 0;
  color: #1b372a;
}
.masthead,
.range,
.presets,
.secondary,
.dates,
form,
.period,
article div,
nav,
.progress,
.refresh {
  display: flex;
  align-items: center;
  gap: 10px;
}
.masthead {
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  margin: 2px 0 18px;
}
h1 {
  margin: 0 0 6px;
  font-size: 25px;
  line-height: 1.25;
  color: #153c2a;
}
p,
footer,
.period {
  margin: 0;
  color: #607269;
  font-size: 12px;
  line-height: 1.65;
}
input,
button {
  color: inherit;
  font: inherit;
}
button {
  background: transparent;
  border: 0;
  cursor: pointer;
  white-space: nowrap;
}
button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.range {
  font-size: 13px;
  flex-wrap: wrap;
}
.presets,
.secondary {
  gap: 2px;
  background: #ebf0ee;
  border-radius: 8px;
  padding: 3px;
  width: fit-content;
}
.presets button,
.secondary button {
  color: #556961;
  padding: 7px 11px;
  font-size: 13px;
}
.presets button[aria-pressed='true'],
.secondary button[aria-pressed='true'] {
  color: var(--accent);
  font-weight: 600;
  background: white;
  box-shadow: 0 1px 3px #1f553216;
}
.secondary {
  margin-bottom: 16px;
}
.dates,
.refresh {
  border: 1px solid #d6e0dc;
  border-radius: 8px;
  height: 37px;
  background: white;
  padding: 0 10px;
}
.dates span {
  color: #7b8c82;
  font-size: 12px;
}
.dates input {
  border: 0;
  padding: 0;
  min-width: 0;
  background: white;
  font-size: 13px;
}
.refresh {
  background: var(--accent);
  color: white;
  padding: 0 14px;
  gap: 6px;
  border-color: var(--accent);
}
svg {
  width: 16px;
  height: 16px;
  flex: none;
}
.notice,
.progress {
  padding: 12px 14px;
  background: #fff4de;
  color: #814610;
  margin-bottom: 14px;
  border-radius: 8px;
  font-size: 13px;
}
.notice button {
  text-decoration: underline;
}
.progress {
  color: #20593f;
  background: #ebf6ef;
}
.progress span {
  border: 2px solid #aad9bb;
  border-top-color: var(--accent);
  width: 15px;
  height: 15px;
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .progress span {
    animation: none;
  }
}
.highlights {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
article,
.workspace-panel {
  background: white;
  border-radius: 11px;
  border: 1px solid var(--line);
}
article {
  padding: 16px 18px;
}
article div {
  justify-content: space-between;
  color: #52695e;
  font-size: 13px;
  font-weight: 550;
}
article svg {
  color: #55866f;
}
article strong {
  display: block;
  margin: 8px 0 4px;
  font-size: 26px;
  line-height: 1.2;
  letter-spacing: -0.6px;
}
article:first-child {
  background: #145b42;
  border-color: #145b42;
  color: white;
}
article:first-child div,
article:first-child svg,
article:first-child p {
  color: #d2eee2;
}
.period {
  margin: 12px 2px 16px;
  flex-wrap: wrap;
  gap: 6px 22px;
}
.period b {
  color: #334d41;
  font-weight: 600;
}
nav {
  border-bottom: 1px solid var(--line);
  padding: 0 16px;
  gap: 4px;
  flex-wrap: wrap;
}
nav button {
  font-size: 13px;
  padding: 15px 9px 12px;
  color: #52675b;
  border-radius: 0;
  border-bottom: 3px solid transparent;
}
nav button:hover {
  color: var(--accent);
  background: #f4faf7;
}
nav button[aria-pressed='true'] {
  color: var(--accent);
  border-color: var(--accent);
  font-weight: 650;
}
.body {
  padding: 20px;
}
footer {
  margin-top: 12px;
}
@media (max-width: 1120px) {
  .highlights {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  nav {
    gap: 0;
    padding: 0 8px;
  }
  nav button {
    padding: 11px 8px 8px;
  }
}
@media (max-width: 680px) {
  .range,
  form {
    width: 100%;
  }
  .presets {
    width: 100%;
  }
  .presets button {
    flex: 1;
  }
  .dates {
    flex: 1;
    padding: 0 6px;
    gap: 4px;
    min-width: 0;
  }
  .dates input {
    flex: 1;
    width: 0;
    font-size: 12px;
  }
  .refresh {
    padding: 0 9px;
  }
  .highlights {
    gap: 8px;
  }
  article,
  .body {
    padding: 12px;
  }
  article div {
    font-size: 12px;
  }
  article strong {
    font-size: 21px;
  }
  article p {
    font-size: 11px;
  }
  .period {
    display: grid;
    gap: 3px;
    font-size: 11px;
  }
  nav {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 6px;
    gap: 4px;
  }
  nav button {
    padding: 8px 3px;
    border-radius: 6px;
    font-size: 12px;
    border: 0;
  }
  nav button[aria-pressed='true'] {
    background: #e8f6ef;
  }
}
</style>
