<script setup lang="ts">
import { computed, ref } from 'vue'
import type { RevenueInsights } from '@/types/revenue-insights'
import { count, downloadCsv, duration, percent, ratio } from './format'

const props = defineProps<{ report: RevenueInsights }>()
const recent = ref(false)
const cohort = computed(() => (recent.value ? props.report.period : props.report.history))
const overlap = computed(() => cohort.value.singleFirst + cohort.value.memberFirst + cohort.value.simultaneous)
const groups = computed(() => [
  { name: '只买单款', value: cohort.value.singleOnly, color: '#197650' },
  { name: '只买会员', value: cohort.value.memberOnly, color: '#5281ae' },
  { name: '两者都买', value: overlap.value, color: '#d28a33' },
])
const windows = computed(() => [
  { days: 7, eligible: cohort.value.mature7, repeated: cohort.value.repeated7 },
  { days: 30, eligible: cohort.value.mature30, repeated: cohort.value.repeated30 },
  { days: 90, eligible: cohort.value.mature90, repeated: cohort.value.repeated90 },
])
const stages = computed(
  () =>
    [
      ['首笔单买，第二笔仍为单买', cohort.value.firstSingleThenSingle],
      ['首笔单买，第二笔购买会员', cohort.value.firstSingleThenMember],
      [
        '其他第二笔付款',
        cohort.value.repeats - cohort.value.firstSingleThenMember - cohort.value.firstSingleThenSingle,
      ],
    ] as const,
)

function exportCohort() {
  const rows = Object.entries({
    可识别买家: cohort.value.buyers,
    只买单款: cohort.value.singleOnly,
    只买会员: cohort.value.memberOnly,
    先单买后会员: cohort.value.singleFirst,
    先会员后单买: cohort.value.memberFirst,
    同一时间: cohort.value.simultaneous,
    有第二笔付款: cohort.value.repeats,
    '间隔中位数（秒）': cohort.value.medianSeconds,
    '间隔第 75 百分位（秒）': cohort.value.p75Seconds,
    ...Object.fromEntries(stages.value),
    ...Object.fromEntries(
      windows.value.flatMap((w) => [
        [w.days + ' 天观察期完整', w.eligible],
        [w.days + ' 天内复购', w.repeated],
      ]),
    ),
  }).map(([name, value]) => ({
    id: name,
    cells: [
      { text: name, value: name },
      { text: value == null ? '' : String(value), value },
    ],
  }))
  downloadCsv(
    `会员复购-${recent.value ? '期间首购-' + props.report.from : '全部历史'}-${props.report.to}`,
    ['指标', '值'],
    rows,
  )
}
</script>

<template>
  <section class="journey" aria-label="会员与复购">
    <div class="bar">
      <h2>从首购到第二次付款</h2>
      <div class="switch">
        <button type="button" :aria-pressed="!recent" @click="recent = false">全部历史</button>
        <button type="button" :aria-pressed="recent" @click="recent = true">本期首购</button>
      </div>
      <button type="button" class="export" @click="exportCohort">导出 CSV</button>
    </div>
    <p>
      观察至 {{ report.to }}，{{
        recent
          ? '只看 ' + report.from + ' 以来首次付款的买家'
          : '包含自 ' + (report.history.historyStart || '首条记录') + ' 起的历史买家'
      }}。按规范化邮箱识别，购物车合并为一次付款。
    </p>
    <p v-if="cohort.unidentified">{{ count(cohort.unidentified) }} 笔订单缺少买家标识，未参与路径分析。</p>
    <div v-if="!cohort.buyers" class="empty">没有符合条件的付费买家</div>
    <template v-else>
      <div class="counts">
        <div>
          <span>可识别付费买家</span><strong>{{ count(cohort.buyers) }}</strong>
        </div>
        <div>
          <span>已有第二笔付款</span><strong>{{ count(cohort.repeats) }}</strong>
        </div>
        <div>
          <span>复购买家间隔中位数</span><strong>{{ duration(cohort.medianSeconds) }}</strong>
        </div>
        <div>
          <span>间隔第 75 百分位</span><strong>{{ duration(cohort.p75Seconds) }}</strong>
        </div>
      </div>
      <div class="panels">
        <article>
          <h3>单买与会员重叠</h3>
          <div class="stack" aria-hidden="true">
            <div
              v-for="g in groups"
              :key="g.name"
              :style="{ width: (g.value / cohort.buyers) * 100 + '%', background: g.color }"
            />
          </div>
          <div class="line" v-for="g in groups" :key="g.name">
            <span><i :style="{ background: g.color }"></i>{{ g.name }}</span
            ><b>{{ count(g.value) }} 人</b>
            <span>{{ percent(ratio(g.value, cohort.buyers)) }}</span>
          </div>
          <p v-if="overlap">
            其中 {{ count(cohort.singleFirst) }} 人先单买，{{ count(cohort.memberFirst) }} 人先买会员<span
              v-if="cohort.simultaneous"
              >，{{ count(cohort.simultaneous) }} 人同时购买</span
            >。两种购买之间可有其他订单。
          </p>
          <p v-else>尚未观察到两类购买重叠。</p>
        </article>
        <article>
          <h3>首购后的复购率</h3>
          <p>只将已留满对应观察期的首购买家计入分母。</p>
          <div v-for="w in windows" :key="w.days" class="line">
            <span>{{ w.days }} 天内</span><span>{{ count(w.repeated) }} / {{ count(w.eligible) }} 人</span>
            <b>{{ percent(ratio(w.repeated, w.eligible)) }}</b>
          </div>
          <p>各窗口分母不同，横向比较需留意买家构成。间隔只统计已发生的复购。</p>
        </article>
      </div>
      <h3>第二笔付款去向</h3>
      <div class="path" v-for="[name, value] in stages" :key="name">
        <span>{{ name }}</span>
        <div class="rail"><i :style="{ width: (ratio(value, cohort.repeats) || 0) * 100 + '%' }"></i></div>
        <b>{{ count(value) }} 人</b><span>{{ percent(ratio(value, cohort.repeats)) }}</span>
      </div>
      <p>
        只分析有成功付款凭据的单款和 Wristo Premium，含可识别的会员续费。赠送、积分兑换、模拟、已退款和 Studio
        订单已剔除。这里展示购买历史，无法判断当前会员权益或因果关系。
      </p>
    </template>
  </section>
</template>

<style scoped>
.bar,
.switch,
.stack,
.line,
.path {
  display: flex;
  align-items: center;
}
.bar {
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
}
h2,
h3 {
  color: #173629;
  font-size: 18px;
  margin: 0;
}
h2 {
  margin-right: auto;
}
h3 {
  font-size: 15px;
  margin: 0 0 12px;
}
p,
.empty {
  color: #586f63;
  font-size: 13px;
  line-height: 1.65;
  margin: 10px 0 0;
}
.empty {
  padding: 48px 0;
  text-align: center;
}
button {
  padding: 8px 12px;
  cursor: pointer;
  font-size: 13px;
  background: transparent;
  color: #50635a;
  border: none;
}
.switch {
  background: #f1f5f3;
  border-radius: 8px;
  padding: 3px;
}
.switch [aria-pressed='true'],
.export {
  background: white;
  box-shadow: 0 1px 4px #203e2a18;
  color: var(--accent);
  font-weight: 600;
}
.export {
  border: 1px solid var(--line);
}
.counts,
.panels {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 18px 0;
}
.counts div {
  background: #f3f8f6;
  padding: 14px;
  border-radius: 8px;
  color: #536c60;
  font-size: 12px;
}
.counts strong {
  font-size: 22px;
  color: #173629;
  display: block;
  margin-top: 6px;
}
.panels {
  grid-template-columns: 1fr 1fr;
  margin-bottom: 24px;
}
article {
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 18px;
  min-width: 0;
}
.stack,
.rail {
  border-radius: 5px;
  overflow: hidden;
  height: 12px;
  margin: 16px 0;
}
.stack div,
.rail i {
  height: 100%;
}
.line,
.path {
  display: grid;
  grid-template-columns: 1fr auto 68px;
  gap: 12px;
  font-size: 13px;
  padding: 9px 0;
  color: #41584c;
}
.line span:last-child,
.line b,
.path b,
.path span:last-child {
  text-align: right;
}
b {
  color: #1d382a;
}
.line i {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 7px;
  border-radius: 50%;
}
.path {
  grid-template-columns: 190px 1fr 68px 65px;
}
.rail {
  margin: 0;
  background: #f1f5f3;
  height: 8px;
}
.rail i {
  display: block;
  background: #33986e;
  border-radius: 5px;
}
@media (max-width: 900px) {
  .panels {
    grid-template-columns: 1fr;
  }
  .counts {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 600px) {
  .bar h2 {
    width: 100%;
  }
  .counts div,
  article {
    padding: 12px;
  }
  .counts strong {
    font-size: 18px;
  }
  .path {
    grid-template-columns: 1fr auto 58px;
    gap: 6px;
  }
  .rail {
    grid-column: 1/-1;
    grid-row: 2;
  }
  .line {
    gap: 7px;
    font-size: 12px;
  }
}
</style>
