<script setup lang="ts">
import GamePayments from "./GamePayments.vue"
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { computed, ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getGameConfigs, getGameOverview, setGameWebsiteVisibility, type GameConfig, type GameOverviewRow, type GameOverview, type GameMetrics } from '@/api/games'
import DashboardFilterBar from '@/components/dashboard/DashboardFilterBar.vue'
import GameMetricsCards from './GameMetrics.vue'
import GameTrend from './GameTrend.vue'
import { recentRange } from './gameAnalytics.mjs'
const range = ref<[string, string]>(recentRange())
const data = ref<GameOverview | null>(null), loading = ref(false), error = ref(''), query = ref('')
const logos = ref<Record<string, string>>({})
const downloadUrls = ref<Record<string, string>>({})
const configs = ref<Record<string, GameConfig>>({})
const visibilityBusy = ref<Record<string, boolean>>({})
const configLoading = ref(false)
const configError = ref(false)
async function loadConfigs() {
  configError.value = false
  configLoading.value = true
  try {
    const result = await getGameConfigs()
    if (!result.data) throw new Error('Missing game configs')
    configs.value = Object.fromEntries(result.data.map(game => [game.key, game]))
    logos.value = Object.fromEntries(result.data.map(game => [game.key, game.logoUrl]))
    downloadUrls.value = Object.fromEntries(result.data.map(game => [game.key, game.downloadUrl?.trim() || '']))
  } catch { configError.value = true }
  finally { configLoading.value = false }
}
async function toggleWebsiteVisibility(row: GameOverviewRow) {
  const config = configs.value[row.key]
  if (!config || typeof config.websiteVisible !== 'boolean' || visibilityBusy.value[row.key]) return
  const visible = !config.websiteVisible
  visibilityBusy.value[row.key] = true
  try {
    try {
      await ElMessageBox.confirm(
        visible
          ? `重新上线「${row.nameZh || row.name}」？游戏启用且已配置商店链接时，将在 wristo.io 展示。`
          : `下线「${row.nameZh || row.name}」？下线后将不在 wristo.io 展示，已安装游戏的使用和成绩上传不受影响。`,
        visible ? '重新上线到网站' : '从网站下线',
        { type: 'warning', confirmButtonText: visible ? '重新上线' : '下线', cancelButtonText: '取消' },
      )
    } catch { return }
    const result = await setGameWebsiteVisibility(row.key, visible)
    if (typeof result.data?.websiteVisible !== 'boolean') throw new Error('Missing visibility state')
    configs.value[row.key] = result.data
    ElMessage.success(visible ? '已重新上线到网站' : '已从网站下线')
  } catch { ElMessage.error('网站展示状态更新失败，请重试') }
  finally { visibilityBusy.value[row.key] = false }
}
let requestId = 0
const rows = computed(() => data.value?.games.filter(g => `${g.name} ${g.nameZh} ${g.key}`.toLowerCase().includes(query.value.toLowerCase())) || [])
const totals = computed<GameMetrics>(() => {
  const sum: GameMetrics = { activePlayers: 0, endDayActive: 0, starts: 0, completions: 0, newPlayers: 0, totalPlayers: 0, uploadedRuns: 0, uploadPlayers: 0 }
  for (const game of data.value?.games || []) for (const key of Object.keys(sum) as (keyof GameMetrics)[]) sum[key] += game.metrics[key]
  return sum
})
async function load() {
  const id = ++requestId
  loading.value = true; error.value = ''; data.value = null
  try { const result = await getGameOverview(...range.value); if (!result.data) throw new Error("Missing response data"); if (id === requestId) data.value = result.data }
  catch { if (id === requestId) error.value = '运营数据加载失败，请检查 API 和小游戏数据库迁移后重试。' }
  finally { if (id === requestId) loading.value = false }
}
function quick(days: number) { range.value = recentRange(days); load() }
onMounted(() => { load(); loadConfigs() })
</script>
<template>
  <section class="games-page">
    <DashboardFilterBar eyebrow="GAME OPERATIONS" title="小游戏运营总览" description="查看每款游戏的玩家活跃、游戏次数与运营详情" />
    <div class="filters"><el-button-group><el-button v-for="days in [7,30,90]" :key="days" @click="quick(days)">近 {{ days }} 天</el-button></el-button-group><el-date-picker v-model="range" type="daterange" value-format="YYYY-MM-DD" :clearable="false" start-placeholder="开始日期" end-placeholder="结束日期" @change="load"/><el-button type="primary" :loading="loading" @click="load">刷新数据</el-button><GamePayments /><router-link to="/games/manage">游戏管理</router-link></div>
    <p class="muted">北京时间（Asia/Shanghai）· 最多 366 天。每款游戏独立匿名身份，跨游戏人数相加不代表真实用户去重。</p>
    <el-alert type="info" :closable="false" show-icon title="日活和游戏次数来自新版游戏事件采集，离线活动补传后归入实际发生日。未更新客户端或尚未补传的活动不在其中；历史成绩只计入上传结算。" />
    <el-alert v-if="error" type="error" :title="error" :closable="false" />
    <div v-if="loading" class="placeholder">正在加载游戏运营数据…</div>
    <template v-if="data">
      <GameMetricsCards :metrics="totals" :to="data.to" aggregate />
      <el-card shadow="never">
        <template #header><h2>每日趋势</h2></template>
        <p class="muted">全部游戏按日汇总 · 日活为各游戏分别去重后相加，跨游戏不去重。点击图例可切换曲线，拖动底部滑块可缩放日期范围。</p>
        <GameTrend v-if="data.daily?.length" :items="data.daily" />
        <el-empty v-else :description="data.daily ? '所选日期暂无每日数据' : '当前接口暂未提供每日趋势数据，请更新 API 后刷新'" />
      </el-card>
      <el-card shadow="never"><template #header><div class="filters"><h2>各游戏运营数据</h2><el-input v-model="query" placeholder="搜索游戏名称或标识" clearable style="max-width:280px" aria-label="搜索游戏"/></div></template>
        <el-alert v-if="configError" type="warning" title="游戏配置加载失败，网站展示操作暂不可用" :closable="false"><el-button link type="primary" @click="loadConfigs">重试</el-button></el-alert>
        <el-table :data="rows" stripe empty-text="没有符合条件的游戏">
          <TableActionColumn>
            <template #default="{ row }">
              <div class="game-actions">
                <el-button link :type="configs[row.key]?.websiteVisible ? 'danger' : 'primary'" :loading="visibilityBusy[row.key]" :disabled="configLoading || configError || typeof configs[row.key]?.websiteVisible !== 'boolean'" @click="toggleWebsiteVisibility(row)">{{ configs[row.key]?.websiteVisible === false ? '重新上线' : '下线' }}</el-button>
                <router-link :to="`/games/${row.key}`">运营详情</router-link>
                <el-link v-if="downloadUrls[row.key]" :href="downloadUrls[row.key]" target="_blank" rel="noopener noreferrer" type="primary">跳转到商店 ↗</el-link>
              </div>
            </template>
          </TableActionColumn>

          <el-table-column label="游戏" min-width="240" fixed>
            <template #default="{ row }">
              <div class="game-identity">
                <el-image v-if="logos[row.key]" :src="logos[row.key]" :alt="`${row.nameZh || row.name} Logo`" class="game-logo" fit="contain">
                  <template #error><span class="logo-placeholder">无图片</span></template>
                </el-image>
                <span v-else class="game-logo logo-placeholder">未设置</span>
                <div><router-link :to="`/games/${row.key}`">{{ row.nameZh || row.name }}</router-link><div class="muted">{{ row.key }}</div></div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="游戏状态" width="90"><template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'info'">{{ row.enabled ? '已启用' : '已停用' }}</el-tag></template></el-table-column>
          <el-table-column label="网站展示" width="110">
            <template #default="{ row }">
              <el-tag v-if="!configError && typeof configs[row.key]?.websiteVisible === 'boolean'" :type="configs[row.key].websiteVisible ? 'success' : 'info'">{{ configs[row.key].websiteVisible ? '已上线' : '已下线' }}</el-tag>
              <span v-else class="muted">未知</span>
            </template>
          </el-table-column>
          <el-table-column prop="metrics.endDayActive" label="截止日日活" min-width="110" sortable />
          <el-table-column prop="metrics.activePlayers" label="区间活跃" min-width="105" sortable />
          <el-table-column prop="metrics.starts" label="游戏次数" min-width="105" sortable />
          <el-table-column prop="metrics.completions" label="完成局数" min-width="105" sortable />
          <el-table-column prop="metrics.newPlayers" label="新增玩家" min-width="105" sortable />
          <el-table-column prop="metrics.totalPlayers" label="累计玩家" min-width="105" sortable />
          <el-table-column prop="metrics.uploadedRuns" label="上传结算" min-width="105" sortable />
        </el-table>
      </el-card>
    </template>
  </section>
</template>
<style scoped>
.game-actions{display:flex;align-items:center;gap:12px;white-space:nowrap}
.game-identity{display:flex;align-items:center;gap:12px}.game-logo{width:44px;height:44px;flex-shrink:0;border-radius:8px;background:#f1f5f9}.logo-placeholder{display:flex;align-items:center;justify-content:center;width:44px;height:44px;font-size:12px;color:#738078}
.games-page{padding:24px;display:flex;flex-direction:column;gap:18px}.filters{display:flex;flex-wrap:wrap;gap:12px;align-items:center}.muted{color:#738078;font-size:12px;margin:0;line-height:1.7}h2{font-size:16px;margin:0;margin-right:auto}a{color:#168456;text-decoration:none}.placeholder{padding:50px;text-align:center;color:#738078}@media(max-width:680px){.games-page{padding:14px}.filters :deep(.el-date-editor){max-width:100%;width:100%}}
</style>
