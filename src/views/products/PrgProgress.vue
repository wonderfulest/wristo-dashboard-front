<template>
  <div ref="root" class="install-progress">
    <button v-if="failed" type="button" @click="refresh">安装包状态读取失败，重试</button>
    <span v-else-if="!state">查询安装包…</span>
    <span v-else-if="!state.version">暂无可用 IQ</span>
    <template v-else>
      <span>最新 IQ {{ state.version }} 已完成</span>
      <span :class="{ ready: state.total && state.ready === state.total }">
        PRG {{ state.total ? state.ready + '/' + state.total : '机型待确认' }}
      </span>
      <button type="button" @click="refresh" :disabled="loading">刷新</button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { getPrgProgress, type PrgProgress } from '@/api/products'

const props = defineProps<{ appId: number }>()
const root = ref<HTMLElement>()
const state = ref<PrgProgress>()
const failed = ref(false)
const loading = ref(false)
let visible = false
let timer: number | undefined
let observer: IntersectionObserver

async function refresh() {
  if (!visible || loading.value) return
  window.clearTimeout(timer)
  loading.value = true
  try {
    const { data } = await getPrgProgress(props.appId)
    state.value = data
    failed.value = false
    if (visible && data && data.ready < data.total) timer = window.setTimeout(refresh, 15000)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) void refresh()
    else window.clearTimeout(timer)
  })
  observer.observe(root.value!)
})
onUnmounted(() => {
  visible = false
  observer.disconnect()
  window.clearTimeout(timer)
})
</script>

<style scoped>
.install-progress { display: flex; flex-wrap: wrap; gap: 8px; font-size: 12px; color: var(--el-text-color-secondary); }
.ready { color: var(--el-color-success); }
button { background: none; border: none; padding: 0; color: var(--el-color-primary); cursor: pointer; }
</style>
