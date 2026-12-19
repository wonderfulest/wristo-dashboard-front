<template>
  <main class="analysis" :aria-busy="loading">
    <header>
      <div>
        <h1>国内搜索分析</h1>
        <p>按搜索次数统计，翻页和重复点击不重复计数。</p>
      </div>
      <div class="toolbar">
        <el-radio-group v-model="source" aria-label="搜索渠道">
          <el-radio-button value="ALL">全部渠道</el-radio-button>
          <el-radio-button value="WEB">国内站</el-radio-button>
          <el-radio-button value="WECHAT">微信小程序</el-radio-button>
        </el-radio-group>
        <el-select v-model="days" aria-label="统计时间" style="width: 128px">
          <el-option v-for="n in [1, 7, 30, 90]" :key="n" :value="n" :label="n === 1 ? '近 24 小时' : '近 ' + n + ' 天'" />
        </el-select>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
    </header>
    <el-alert v-if="error" title="无法读取国内搜索数据，请稍后刷新。" type="error" :closable="false" />
    <el-skeleton v-else-if="loading" animated :rows="7" />
    <template v-else-if="report">
      <div class="summary">
        <section v-for="item in metrics" :key="item.label">
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
          <small>{{ item.caption }}</small>
        </section>
      </div>
      <section class="ranking">
        <div class="tabs">
          <button v-for="tab in tabs" :key="tab.key" :aria-pressed="active === tab.key" @click="active = tab.key">{{ tab.title }}</button>
          <span>最多展示前 100 个关键词</span>
        </div>
        <div class="scroll">
          <table v-if="rows.length">
            <thead><tr><th>关键词</th><th>搜索次数</th><th>无结果</th><th>仅有推荐</th><th>点击率</th><th>购买转化率</th></tr></thead>
            <tbody>
              <tr v-for="(row, i) in rows" :key="row.keyword || ''">
                <td><small>{{ String(i + 1).padStart(2, '0') }}</small>{{ row.keyword }}</td>
                <td><div class="volume"><div class="track"><div :style="{ width: (100 * row.searches / maxCount) + '%' }" /></div>{{ count(row.searches) }}</div></td>
                <td :class="{ warn: row.zeros }">{{ count(row.zeros) }}</td>
                <td>{{ count(row.noDirect) }}</td>
                <td>{{ rate(row.clicks, row.searches) }}</td>
                <td>{{ rate(row.buyers, row.searches) }}</td>
              </tr>
            </tbody>
          </table>
          <el-empty v-else :description="report.total.searches ? '该范围内没有此类关键词' : '该范围内暂无搜索记录'" />
        </div>
      </section>
      <footer>点击率和购买转化率均以搜索次数为分母。用户点击结果后 24 小时内为同款表盘下单，支付确认后归入最近一次点击。仅统计国内站单品及购物车、微信小程序单品，不含会员和积分兑换。</footer>
    </template>
  </main>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { searchReport, type SearchReport } from '@/api/search-analytics'

const tabs = [{ key: 'popular', title: '热门搜索' }, { key: 'empty', title: '无结果' }, { key: 'expanded', title: '仅有推荐' }] as const
const active = ref<(typeof tabs)[number]['key']>('popular')
const source = ref('ALL')
const days = ref(7)
const loading = ref(false)
const error = ref(false)
const report = ref<SearchReport>()
const count = (n: number) => n.toLocaleString('zh-CN')
const rate = (n: number, all: number) => all ? (100 * n / all).toFixed(1) + '%' : '—'
const rows = computed(() => report.value?.[active.value] ?? [])
const maxCount = computed(() => Math.max(1, ...rows.value.map(r => r.searches)))
const metrics = computed(() => {
  const t = report.value?.total
  return t ? [
    { label: '搜索次数', value: count(t.searches), caption: count(t.noDirect) + ' 次仅有推荐' },
    { label: '无结果率', value: rate(t.zeros, t.searches), caption: count(t.zeros) + ' 次无结果' },
    { label: '点击率', value: rate(t.clicks, t.searches), caption: count(t.clicks) + ' 次搜索产生点击' },
    { label: '购买转化率', value: rate(t.buyers, t.searches), caption: count(t.buyers) + ' 次搜索产生购买' },
  ] : []
})
let sequence = 0
async function load() {
  const ticket = ++sequence
  loading.value = true
  error.value = false
  try {
    const result = await searchReport(days.value, source.value)
    if (ticket === sequence) report.value = result.data
  } catch {
    if (ticket === sequence) error.value = true
  } finally {
    if (ticket === sequence) loading.value = false
  }
}
watch([days, source], load, { immediate: true })
</script>
<style scoped>
.analysis { padding: 22px; color: var(--el-text-color-primary); font-variant-numeric: tabular-nums; }
header, .toolbar, .tabs, .volume { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
header { justify-content: space-between; margin-bottom: 22px; }
h1 { font-size: 22px; margin: 0; }
p, small, footer, .tabs span { color: var(--el-text-color-secondary); font-size: 13px; }
p { margin: 7px 0 0; }
.summary, .ranking { border: 1px solid var(--el-border-color-lighter); background: var(--el-bg-color); border-radius: 10px; }
.summary { display: grid; grid-template-columns: repeat(4, 1fr); margin-bottom: 18px; }
.summary section { padding: 20px 24px; font-size: 14px; border-left: 1px solid var(--el-border-color-lighter); }
.summary section:first-child { border: none; }
strong { display: block; font-size: 30px; margin: 8px 0; letter-spacing: -.6px; }
.tabs { padding: 0 20px; gap: 24px; }
.tabs button { background: transparent; color: inherit; border: 0; border-bottom: 3px solid transparent; padding: 18px 0 14px; font: inherit; font-size: 14px; cursor: pointer; }
.tabs button[aria-pressed=true] { color: var(--el-color-primary); border-color: currentColor; font-weight: 600; }
.tabs span { margin-left: auto; }
.scroll { overflow: auto; max-height: 60vh; }
table { border-collapse: collapse; width: 100%; min-width: 750px; font-size: 14px; }
td, th { padding: 14px 20px; text-align: right; border-bottom: 1px solid var(--el-border-color-lighter); white-space: nowrap; }
th { background: var(--el-fill-color-light); color: var(--el-text-color-secondary); position: sticky; top: 0; }
td:first-child, th:first-child { text-align: left; max-width: 260px; overflow: hidden; text-overflow: ellipsis; }
td small { display: inline-block; min-width: 32px; }
tr:hover td { background: var(--el-fill-color-lighter); }
.volume { justify-content: flex-end; flex-wrap: nowrap; }
.track { width: 80px; background: var(--el-fill-color); margin-right: 12px; }
.track div { height: 5px; background: #149581; border-radius: 3px; }
.warn { color: var(--el-color-warning-dark-2); }
footer { margin: 16px 0; line-height: 1.8; }
@media(max-width: 900px) {
  .summary { grid-template-columns: 1fr 1fr; }
  .summary section { padding: 14px; }
  .analysis { padding: 12px; }
  .tabs span { display: none; }
}
</style>
