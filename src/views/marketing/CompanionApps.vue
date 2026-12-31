<template>
  <div class="config-page">
    <el-card style="margin-bottom:20px">
      <h3>Wristo App 引流统计</h3>
      <el-radio-group v-model="days" @change="refresh">
        <el-radio-button v-for="n in [1,7,30,90]" :key="n" :value="n">{{ n === 1 ? '今天' : '近 ' + n + ' 天' }}</el-radio-button>
      </el-radio-group>
      <el-button :loading="loading" @click="refresh">刷新</el-button>
      <p>按 UTC 自然日累计次数。曝光仅统计激活页和购买成功页，商店点击不代表安装。</p>
      <el-alert v-if="failed" title="统计加载失败，请刷新重试" type="error" :closable="false" />
      <el-table v-else v-loading="loading" :data="rows" show-summary max-height="460">
        <el-table-column label="来源" width="140">
          <template #default="{row}">{{ labels[row.source] || row.source }}</template>
        </el-table-column>
        <el-table-column label="表盘 ID">
          <template #default="{row}">{{ Number(row.appId) || '未知' }}</template>
        </el-table-column>
        <el-table-column prop="impressions" label="引导曝光" sortable />
        <el-table-column prop="visits" label="下载页访问" sortable />
        <el-table-column prop="ios" label="App Store 点击" sortable />
        <el-table-column prop="android" label="Google Play 点击" sortable />
      </el-table>
    </el-card>
    <CompanionAppsConfig class="config-card" />
  </div>
</template>

<script setup lang="ts">
import CompanionAppsConfig from '@/components/ops/CompanionAppsConfig.vue'
import { onMounted, ref } from 'vue'
import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

type Row = { source: string, appId: number, impressions: number, visits: number, ios: number, android: number }
const labels: Record<string,string> = { garmin:'Garmin', unlock:'激活页', success:'购买成功页', direct:'直接访问' }
const rows = ref<Row[]>([])
const days = ref(30)
const loading = ref(false)
const failed = ref(false)
let sequence = 0
async function refresh() {
  const current = ++sequence
  loading.value = true
  failed.value = false
  try {
    const result: ApiResponse<Row[]> = await instance.get('/admin/ga/app-referral', { params: { days: days.value } })
    if (!Array.isArray(result.data)) throw new Error()
    if (current === sequence) rows.value = result.data
  } catch {
    if (current === sequence) failed.value = true
  } finally {
    if (current === sequence) loading.value = false
  }
}
onMounted(refresh)
</script>

<style scoped>
.config-page { padding: 20px; }
.config-card { margin-top: 0; }
</style>
