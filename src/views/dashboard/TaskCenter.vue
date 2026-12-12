<template>
  <div class="tasks">
    <header>
      <h1>任务中心</h1>
      <el-button :loading="busy" @click="refresh">全部刷新</el-button>
    </header>
    <OperationsInbox :key="'ops' + revision" />
    <ReviewCenter :key="'reviews' + revision" />
    <section>
      <header>
        <h2>国内目录同步</h2>
        <router-link to="/dashboard">工作台管理工具 ↗</router-link>
      </header>
      <el-alert v-if="syncError" title="同步状态加载失败，请刷新重试" type="error" :closable="false" />
      <template v-else-if="sync">
        <div class="stats">
          <div>
            同步状态<strong>{{ !sync.configured ? '未配置' : sync.enabled ? '已启用' : '已关闭' }}</strong>
          </div>
          <div>
            已追踪<strong>{{ sync.tracked }}</strong>
          </div>
          <div>
            待同步<strong>{{ sync.pending }}</strong>
          </div>
          <div>
            重试中<strong>{{ sync.retrying }}</strong>
          </div>
        </div>
        <small>最早待同步 {{ sync.oldestPendingAt || '—' }}　最近送达 {{ sync.lastDeliveredAt || '—' }}</small>
      </template>
      <p v-else>正在获取同步状态…</p>
    </section>
    <section>
      <header>
        <h2>邮件任务</h2>
        <router-link to="/marketing/campaigns">营销工作区 ↗</router-link>
      </header>
      <el-alert v-if="mailError" title="邮件任务加载失败，请刷新重试" type="error" :closable="false" />
      <template v-else>
        <el-radio-group v-model="filter" size="small"
          ><el-radio-button value="">全部</el-radio-button><el-radio-button value="ACTIVE">启用中</el-radio-button
          ><el-radio-button value="PAUSED">已暂停</el-radio-button
          ><el-radio-button value="error">有异常</el-radio-button></el-radio-group
        >
        <p v-if="!mail">正在加载邮件任务…</p>
        <el-empty v-else-if="!visible.length" description="暂无符合条件的邮件任务" :image-size="56" />
        <article v-for="row in visible" :key="row.id">
          <header>
            <strong>{{ row.payload.name || '任务 #' + row.id }}</strong
            ><el-button link type="primary" @click="history(row)">执行记录</el-button>
          </header>
          <small>{{ labels[row.status] }} · 下次执行 {{ displayDate(row.nextRunAt) }}</small>
          <p v-if="row.lastError" class="error">{{ row.lastError }}</p>
        </article>
      </template>
    </section>
    <el-drawer v-model="drawer" :title="selected?.payload.name + ' · 执行记录'" size="min(580px,100vw)">
      <p v-if="runError">加载失败，请重新打开执行记录</p>
      <p v-else-if="!runs">正在加载…</p>
      <el-empty v-else-if="!runs.length" description="暂无执行记录" />
      <article v-for="run in runs" :key="run.id">
        <header>
          <strong>#{{ run.campaignId }} · {{ runStatusLabels[run.status] }}</strong>
          <router-link :to="{ path: '/marketing/push-records', query: { campaignId: run.campaignId } }"
            >推送记录 ↗</router-link
          >
        </header>
        <p>{{ displayDate(run.scheduledAt) }} · 收件人数 {{ run.recipientCount }}</p>
        <el-button link type="primary" @click="progress(run.campaignId)">查看发送进度</el-button>
        <p v-if="stats[run.campaignId]">{{ stats[run.campaignId] }}</p>
      </article>
    </el-drawer>
  </div>
</template>
<script setup lang="ts">
import {mailProgress} from '@/utils/taskSummary'
import { computed, ref } from 'vue'
import OperationsInbox from '@/components/dashboard/OperationsInbox.vue'
import ReviewCenter from '@/components/dashboard/ReviewCenter.vue'
import { getCnCatalogStatus, type CnCatalogStatus } from '@/api/app-management'
import { listWorkflows, workflowRuns, unwrap, type Workflow } from '@/api/marketing-workflow'
import { getCampaignAnalytics } from '@/api/campaign-analytics'
import type { CampaignPlanRun } from '@/api/campaign-plan'
import { displayDate, runStatusLabels } from '@/utils/marketingLabels'
const revision = ref(0),
  busy = ref(false),
  mailError = ref(false),
  syncError = ref(false)
const sync = ref<CnCatalogStatus>(),
  mail = ref<Workflow[]>(),
  filter = ref('')
const labels = { DRAFT: '草稿', ACTIVE: '启用中', PAUSED: '已暂停' }
const visible = computed(() =>
  (mail.value || []).filter((row) =>
    filter.value === 'error' ? row.lastError : !filter.value || row.status === filter.value,
  ),
)
async function refresh() {
  if (busy.value) return
  busy.value = true
  revision.value++
  sync.value = undefined
  mail.value = undefined
  mailError.value = syncError.value = false
  await Promise.all([
    getCnCatalogStatus()
      .then((res) => {
        const data = unwrap(res)
        if (![data.pending, data.tracked, data.retrying].every((n) => Number.isSafeInteger(n) && n >= 0))
          throw Error()
        sync.value = data
      })
      .catch(() => (syncError.value = true)),
    listWorkflows()
      .then((res) => {
        const rows = unwrap(res)
        if (!Array.isArray(rows)) throw Error()
        mail.value = rows
      })
      .catch(() => (mailError.value = true)),
  ])
  busy.value = false
}
const drawer = ref(false),
  selected = ref<Workflow>(),
  runs = ref<CampaignPlanRun[]>(),
  runError = ref(false)
const stats = ref<Record<number, string>>({})
let request = 0
async function history(row: Workflow) {
  const current = ++request
  selected.value = row
  drawer.value = true
  runs.value = undefined
  runError.value = false
  stats.value = {}
  try {
    const data = unwrap(await workflowRuns(row.id))
    if (!Array.isArray(data)) throw Error()
    if (current === request) runs.value = data
  } catch {
    if (current === request) runError.value = true
  }
}
async function progress(id: number) {
  const values = stats.value
  if (values[id] === '加载中…') return
  values[id] = '加载中…'
  try {
    const data = unwrap(await getCampaignAnalytics(id))
    values[id] = mailProgress(data)
  } catch {
    values[id] = '无法获取进度，请重试'
  }
}
refresh()
</script>
<style scoped>
.tasks {
  max-width: 1380px;
  margin: auto;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
h1,
h2 {
  margin: 0;
  font-size: 19px;
}
h1 {
  font-size: 24px;
}
section,
.tasks :deep(.review-center) {
  background: white;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 18px;
  margin-top: 20px;
}
section > header {
  margin-bottom: 16px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}
.stats div {
  background: var(--canvas);
  padding: 14px;
  border-radius: 8px;
  font-size: 13px;
}
.stats strong {
  display: block;
  font-size: 20px;
  margin-top: 6px;
}
article {
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
small {
  color: #596e63;
}
.error {
  color: #b53520;
}
a {
  font-size: 14px;
  color: var(--accent);
}
</style>
