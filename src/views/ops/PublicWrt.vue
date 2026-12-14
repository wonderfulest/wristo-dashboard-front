<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getWrt, getStats, saveWrt, type State, type Stats } from '@/api/publicWrt'

const state = ref<State>()
const available = ref(false)
const saved = ref('')
const stats = ref<Stats>()
const busy = ref(false)
const error = ref('')
const policy = computed(() => state.value?.policy)
const dirty = computed(() => JSON.stringify(state.value) !== saved.value)
const metrics = computed(() => {
  const s = stats.value
  if (!s) return {}
  const total = s.success + s.failed + s.limited
  return {
    '编译请求': total,
    '成功率': total ? (100 * s.success / total).toFixed(1) + '%' : '—',
    '失败': s.failed,
    '限流': s.limited,
    '平均耗时': total ? Math.round(s.millis / total) + ' ms' : '—'
  }
})

async function refreshStats() {
  try { stats.value = (await getStats()).data }
  catch { stats.value = undefined }
}

async function update(save = false) {
  if (save && state.value && !state.value.policy.enabled) {
    try { await ElMessageBox.confirm('保存后将暂停公开组件目录和新编译请求。', '确认暂停服务？') }
    catch { return }
  }
  busy.value = true
  error.value = ''
  try {
    if (save && state.value) {
      const result = (await saveWrt(state.value)).data
      if (!result) throw new Error()
      state.value = result
      ElMessage.success('编译配置已保存')
    } else {
      const result = (await getWrt()).data
      if (!result) throw new Error()
      available.value = result.available
      state.value = result.state
    }
    saved.value = JSON.stringify(state.value)
  } catch (e: any) {
    error.value = e?.msg || e?.response?.data?.msg || '配置操作失败，请重新加载后核对。'
  } finally { busy.value = false }
}
onMounted(() => Promise.all([update(), refreshStats()]))
</script>

<template>
  <main class="wrt">
    <h2>WRT 在线编译</h2>
    <p>管理 Codex 等外部工具的公开接口。Studio 内部生成和本地 WRT 验证不受影响。</p>
    <section>
      <header><strong>今日请求 · 北京时间</strong><el-button text type="primary" @click="refreshStats">刷新统计</el-button></header>
      <div v-if="stats" class="metrics">
        <div v-for="(value, name) in metrics" :key="name">{{ name }}<b>{{ value }}</b></div>
      </div>
      <p v-else>暂无统计数据，请刷新重试。</p>
      <small>按编译请求统计，含限流和维护期间的请求。失败数不含限流。</small>
    </section>
    <section v-loading="busy">
      <header>
        <strong>服务配置</strong>
        <el-button text @click="update()">重新加载</el-button>
      </header>
      <el-alert v-if="error" type="error" :title="error" :closable="false" />
      <template v-if="policy">
        <el-alert v-if="!available" title="服务器总开关已关闭，保存配置后仍需启用总开关。" type="warning" :closable="false" />
        <el-form label-position="top" :disabled="busy">
          <el-form-item label="公开在线编译"><el-switch v-model="policy.enabled" active-text="开启" inactive-text="暂停" /></el-form-item>
          <el-form-item label="允许上传参考图"><el-switch v-model="policy.images" /></el-form-item>
          <el-form-item label="每个 IP 每分钟请求上限"><el-input-number v-model="policy.perMinute" :min="1" :max="1000" /></el-form-item>
          <el-form-item label="每个 IP 每日请求上限"><el-input-number v-model="policy.perDay" :min="1" :max="100000" /></el-form-item>
          <el-form-item label="单实例并发上限"><el-input-number v-model="policy.concurrency" :min="1" :max="8" /></el-form-item>
          <el-form-item label="单张图片上限（MiB）"><el-input-number v-model="policy.imageMiB" :disabled="!policy.images" :min="1" :max="5" /></el-form-item>
          <el-form-item class="full" label="暂停服务提示"><el-input v-model="policy.message" maxlength="150" show-word-limit /></el-form-item>
        </el-form>
        <footer><small>{{ dirty ? '有未保存的修改' : '保存后对新请求生效' }}</small>
          <el-button type="primary" :disabled="busy || !dirty || !policy.message.trim()" @click="update(true)">保存配置</el-button>
        </footer>
      </template>
    </section>
  </main>
</template>

<style scoped>
.wrt { max-width: 980px; margin: auto; padding: 20px; color: var(--el-text-color-primary); }
h2 { margin: 0; font-size: 22px; }
p, small, .metrics { color: var(--el-text-color-secondary); font-size: 13px; }
section { background: var(--el-bg-color); border: 1px solid var(--el-border-color-light); border-radius: 12px; margin-top: 18px; padding: 18px 24px; }
header, footer { display: flex; align-items: center; justify-content: space-between; }
.metrics, form { display: grid; grid-template-columns: repeat(auto-fit,minmax(126px,1fr)); gap: 16px; margin: 18px 0; }
.metrics b { display: block; margin-top: 6px; color: var(--el-text-color-primary); font-size: 24px; font-variant-numeric: tabular-nums; }
form { grid-template-columns: repeat(auto-fit,minmax(min(100%,310px),1fr)); }
.full { grid-column: 1 / -1; }
footer { border-top: 1px solid var(--el-border-color-light); padding-top: 16px; }
</style>
