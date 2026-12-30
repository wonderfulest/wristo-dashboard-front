<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { appleWatch } from '@/api/appleWatch'
import { kinds, type Insights } from '@/types/appleWatch'
import { message, percent } from './operations'

const report = ref<Insights>()
const audience = computed(() => report.value?.audience)
const error = ref('')
const controller = new AbortController()

async function load() {
  error.value = ''
  try {
    const value = await appleWatch.insights(controller.signal)
    if (!controller.signal.aborted) report.value = value
  } catch (e) {
    if (!controller.signal.aborted) error.value = message(e)
  }
}

onMounted(load)
onBeforeUnmount(() => controller.abort())
</script>

<template>
  <section class="panel audience" aria-labelledby="apple-audience">
    <h2 id="apple-audience">近 30 天 · Apple Watch 用户</h2>
    <p v-if="error" role="alert">{{ error }} <button @click="load">重试</button></p>
    <p v-else-if="!report || !audience" role="status">正在统计账号和添加结果…</p>
    <template v-else>
      <small>按有表盘活动的登录账号去重。仅有 iOS 登录或访客活动的用户不计入账号数。</small>
      <dl>
        <div>
          <dt>活跃账号</dt><dd>{{ audience.active }}</dd>
          <small>{{ audience.premium }} 个曾享有 Premium</small>
        </div>
        <div>
          <dt>已关联 Garmin</dt><dd>{{ audience.linkedGarmin }}</dd>
          <small>其中 {{ audience.linkedPremium }} 个曾享有 Premium</small>
        </div>
        <div>
          <dt>上期账号回访率</dt><dd>{{ percent(audience.returning, audience.previous) }}</dd>
          <small>上期 {{ audience.previous }} 个，本期回访 {{ audience.returning }} 个</small>
        </div>
        <div>
          <dt>查看后收藏率</dt><dd>{{ percent(report.favorites.favoritedPairs, report.favorites.viewedPairs) }}</dd>
          <small>{{ report.favorites.favoritedPairs }} / {{ report.favorites.viewedPairs }} 组账号与商品</small>
        </div>
        <div>
          <dt>普通用户转为 Premium</dt><dd>{{ percent(audience.becamePremium, audience.startedFree) }}</dd>
          <small>{{ audience.becamePremium }} / {{ audience.startedFree }} 个期初普通账号</small>
        </div>
      </dl>
      <details>
        <summary>统计口径</summary>
        <p>上期为此前 30 天。关联 Garmin 指当前连接了 Garmin 账号。收藏率按登录账号和商品组合统计，需先查看再收藏。会员变化从本期第一次活动算起，包含跨渠道开通和恢复权益，无法据此归因购买。无有效分母时显示“—”。</p>
      </details>
      <h3>按表盘类型查看添加结果</h3>
      <small>含访客。按事件发生时的商品版本归类。交付、发起和系统回报分别计数，前置校验失败也可能产生失败事件。</small>
      <div v-if="report.results.length" class="overflow">
        <table aria-label="按表盘类型统计添加结果">
          <thead><tr>
            <th>类型</th><th>交付原包</th><th>发起添加</th><th>系统成功</th>
            <th>取消</th><th>拒绝</th><th>不兼容</th><th>失败</th>
          </tr></thead>
          <tbody><tr v-for="row in report.results" :key="row.faceType">
            <td>{{ kinds[row.faceType] }}</td><td>{{ row.downloads }}</td><td>{{ row.attempts }}</td>
            <td>{{ row.added }}</td><td>{{ row.cancelled }}</td><td>{{ row.denied }}</td>
            <td>{{ row.incompatible }}</td><td>{{ row.failed }}</td>
          </tr></tbody>
        </table>
      </div>
      <p v-else class="empty">暂无添加活动</p>
    </template>
  </section>
</template>

<style scoped>
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); gap: 14px; margin: 20px 0 14px; }
dt { color: #405e55; }
dd { color: #075f50; font-size: 26px; font-weight: 650; line-height: 1.45; margin: 0; }
details { margin-bottom: 22px; }
summary { color: #075f50; cursor: pointer; }
.audience table td { min-width: auto; }
.audience th:not(:first-child), .audience td:not(:first-child) { text-align: right; font-variant-numeric: tabular-nums; }
</style>
