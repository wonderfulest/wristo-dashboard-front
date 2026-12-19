<template>
  <el-card shadow="never" v-loading="loading">
    <header>
      <h2>garminface.com → wristo.io</h2>
      <el-radio-group v-model="days" :disabled="loading" @change="load">
        <el-radio-button v-for="n in [7, 30, 90]" :key="n" :value="n">近 {{ n }} 天</el-radio-button>
      </el-radio-group>
      <el-button :disabled="loading" @click="load">刷新</el-button>
    </header>
    <p>访问人数按 GarminFace 浏览用户去重，点击次数包含重复点击。实际到站人数按打开带 utm_source=garminface 的 Wristo 页面的用户每日去重。</p>
    <el-alert v-if="error" type="error" :closable="false" :title="error" />
    <template v-if="report">
      <p>GA4 · {{ report.timezone }} · 最近数据可能延迟。无记录的日期显示为 0，埋点上线前的数据无法补录。</p>
      <el-alert v-if="report.limited" type="warning" :closable="false" title="GA4 可能应用了数据阈值或抽样，部分数据可能不完整。" />
    </template>
    <div v-show="report" ref="plot" class="plot"></div>
    <el-table v-if="report" :data="report.daily" stripe max-height="530">
      <el-table-column prop="date" label="日期" min-width="120" />
      <el-table-column v-for="item in metrics" :key="item.key" :prop="item.key" :label="item.name" align="right" min-width="115" />
    </el-table>
  </el-card>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { TooltipComponent, GridComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { getGarminFaceTraffic, type TrafficReport } from '@/api/garminface'

echarts.use([LineChart, TooltipComponent, GridComponent, LegendComponent, CanvasRenderer])
const metrics = [
  { name: '访问人数', key: 'visitors' },
  { name: '点击次数', key: 'clicks' },
  { name: '实际到站人数', key: 'arrivals' }
] as const
const days = ref(30)
const report = ref<TrafficReport>()
const loading = ref(false)
const error = ref('')
const plot = ref<HTMLElement>()
let chart: echarts.ECharts | undefined
let observer: ResizeObserver | undefined

async function load() {
  loading.value = true
  error.value = ''
  report.value = undefined
  try {
    const { data } = await getGarminFaceTraffic(days.value)
    if (!data) throw new Error("Missing report")
    const rows = [...data.daily].reverse()
    report.value = data
    await nextTick()
    if (!plot.value) return
    if (!chart) {
      chart = echarts.init(plot.value)
      observer = new ResizeObserver(() => chart?.resize())
      observer.observe(plot.value)
    }
    chart.setOption({
      color: ['#3566d6', '#cf7614', '#008779'],
      legend: { top: 8 },
      tooltip: { trigger: 'axis' },
      grid: { left: 12, right: 24, top: 58, bottom: 12, containLabel: true },
      xAxis: { type: 'category', data: rows.map(row => row.date), boundaryGap: false },
      yAxis: { type: 'value', minInterval: 1 },
      series: metrics.map(({ name, key }) => ({
        name, type: 'line', showSymbol: days.value === 7, data: rows.map(row => row[key])
      }))
    })
  } catch (e) {
    error.value = (e as { msg?: string })?.msg || '引流统计加载失败，请稍后刷新'
  } finally {
    loading.value = false
  }
}
onMounted(load)
onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
})
</script>

<style scoped>
header { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
h2 { margin: 0 auto 0 0; font-size: 18px; }
p { color: var(--el-text-color-regular); font-size: 13px; line-height: 1.6; }
.plot { height: 300px; margin: 16px 0; }
</style>
