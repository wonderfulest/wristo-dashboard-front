<template>
  <div class="workspace">
    <header>
      <div>
        <h1>邮件营销</h1>
        <p>从草稿到发送，在同一个工作区完成。</p>
      </div>
      <el-button
        type="primary"
        size="large"
        @click="router.push('/marketing/campaigns/new')"
        >新建邮件活动</el-button
      >
    </header>
    <MarketingWorkflowNav />
    <div class="toolbar">
      <el-input
        v-model="search"
        placeholder="搜索活动名称"
        clearable
        aria-label="搜索活动名称"
        style="width: 240px"
      /><el-select
        v-model="typeFilter" clearable placeholder="全部类型" style="width: 165px">
        <el-option v-for="(label,key) in campaignTypes" :key="key" :label="label" :value="key" />
      </el-select>
      <el-select
        v-model="status"
        clearable
        placeholder="全部状态"
        style="width: 160px"
        ><el-option
          v-for="(label, key) in labels"
          :key="key"
          :value="key"
          :label="label" /></el-select
      ><el-button @click="load">刷新</el-button
      ><router-link to="/marketing/campaigns/history"
        >查看历史活动与推送记录</router-link
      >
    </div>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-table
      v-loading="loading"
      :data="filtered"
      empty-text="还没有邮件活动，点击「新建邮件活动」开始。"
      @row-click="showDetail"
    >
      <TableActionColumn
        ><template #default="{ row }"
          ><el-button link type="primary" @click.stop="showDetail(row)"
            >详情与历史</el-button
          ><el-button
            v-if="row.status !== 'ACTIVE'"
            link
            type="primary"
            @click.stop="router.push(`/marketing/campaigns/${row.id}/edit`)"
            >继续编辑</el-button
          ><el-button v-else link type="warning" @click.stop="pause(row)"
            >暂停</el-button
          ></template
        ></TableActionColumn
      >
      <el-table-column label="活动类型" width="145" :formatter="typeLabel" />
      <el-table-column label="邮件活动" min-width="240"
        ><template #default="{ row }"
          ><strong>{{ row.payload.name || '未命名草稿' }}</strong>
          <p class="secondary">
            {{ row.payload.subject || '尚未填写主题' }}
          </p></template
        ></el-table-column
      >
      <el-table-column label="状态" width="100"
        ><template #default="{ row }"
          ><el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">{{
            labels[row.status as Workflow['status']]
          }}</el-tag></template
        ></el-table-column
      >
      <el-table-column label="发送方式" width="140"
        ><template #default="{ row }">{{
          modes[row.payload.mode as WorkflowPayload['mode']]
        }}</template></el-table-column
      >
      <el-table-column label="下一次发送 / 排期错误" min-width="220"
        ><template #default="{ row }"
          ><span>{{
            row.nextRunAt
              ? new Date(row.nextRunAt).toLocaleString('zh-CN', {
                  timeZone: row.payload.timeZone,
                }) +
                ' · ' +
                row.payload.timeZone
              : '—'
          }}</span>
          <p v-if="row.lastError" class="schedule-error">
            {{ row.lastError }}
          </p></template
        ></el-table-column
      >
    </el-table>
    <el-drawer
      v-model="detailVisible"
      :title="selected?.payload.name || '活动详情'"
      size="min(900px, 95vw)"
    >
      <template v-if="selected"
        ><el-alert
          v-if="selected.lastError"
          :title="selected.lastError"
          type="error"
          :closable="false" />
        <p>
          「已启用」表示发送任务已启动，不代表全部投递成功；请查看发送历史。
        </p>
        <el-descriptions :column="1" border
          ><el-descriptions-item label="状态">{{
            labels[selected.status]
          }}</el-descriptions-item
          ><el-descriptions-item label="发送方式"
            >{{ modes[selected.payload.mode] }} ·
            {{ selected.payload.timeZone }}</el-descriptions-item
          ><el-descriptions-item label="分群"
            >#{{ selected.payload.segmentId || '未选择' }}</el-descriptions-item
          ><el-descriptions-item label="版本">{{
            selected.revision
          }}</el-descriptions-item></el-descriptions
        >
        <div class="toolbar">
          <el-button
            v-if="selected.status !== 'ACTIVE'"
            type="primary"
            @click="router.push(`/marketing/campaigns/${selected.id}/edit`)"
            >编辑邮件活动</el-button
          ><el-button v-else type="warning" @click="pause(selected)"
            >暂停自动发送</el-button
          >
        </div>
        <h3>发送历史</h3>
        <p>
          「处理完成」表示本期处理结束，不代表每封邮件均已成功投递。请查看推送记录或效果统计。
        </p>
        <el-alert v-if="runsError" :title="runsError" type="error" /><el-table
          v-loading="runsLoading"
          :data="runs"
          empty-text="尚无发送历史"
          ><el-table-column prop="campaignId" label="活动 ID" /><el-table-column
            label="状态"
            ><template #default="{ row }">{{
              runStatusLabels[row.status] || row.status
            }}</template></el-table-column
          ><el-table-column
            prop="recipientCount"
            label="收件人数"
          /><el-table-column label="详情"
            ><template #default="{ row }"
              ><router-link
                :to="{
                  path: '/marketing/push-records',
                  query: { campaignId: row.campaignId },
                }"
                >推送记录</router-link
              ><el-button
                link
                type="primary"
                @click="showAnalytics(row.campaignId)"
                >效果统计</el-button
              ></template
            ></el-table-column
          ></el-table
        >
        <h3>邮件内容</h3>
        <WorkflowMailPreview
          :payload="selected.payload"
          :workflow-id="selected.status === 'ACTIVE' ? selected.id : undefined"
      /></template> </el-drawer
    ><CampaignAnalyticsDialog
      v-model:visible="analyticsVisible"
      :campaign="analyticsCampaign"
    />
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { campaignTypes, campaignType, type CampaignType } from '@/utils/marketingWorkflow'
import { runStatusLabels } from '@/utils/marketingLabels'
import { getCampaign } from '@/api/promotion'
import type { CampaignVO } from '@/types/promotion'
import CampaignAnalyticsDialog from './components/CampaignAnalyticsDialog.vue'
import { useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import {
  listWorkflows,
  pauseWorkflow,
  workflowRuns,
  unwrap,
  failure,
  type Workflow,
  type WorkflowPayload,
} from '@/api/marketing-workflow'
import type { CampaignPlanRun } from '@/api/campaign-plan'
import MarketingWorkflowNav from './components/MarketingWorkflowNav.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import WorkflowMailPreview from './components/WorkflowMailPreview.vue'
const router = useRouter(),
  rows = ref<Workflow[]>([]),
  loading = ref(false),
  error = ref(''),
  search = ref(''),
  status = ref('')
const labels = { DRAFT: '草稿', ACTIVE: '已启用', PAUSED: '已暂停' },
  modes = {
    IMMEDIATE: '立即发送',
    ONCE: '定时发送',
    WEEKLY: '每周发送',
    MONTHLY: '每月发送',
  }
function typeLabel(row: Workflow) {
  const type = campaignType(row.payload.variables)
  return type ? campaignTypes[type] : '类型待修正'
}
const typeFilter = ref<CampaignType>()
const filtered = computed(() =>
  rows.value.filter(
    (r) =>
      (!typeFilter.value || campaignType(r.payload.variables) === typeFilter.value) &&
      (!status.value || r.status === status.value) &&
      (r.payload.name || '').includes(search.value),
  ),
)
async function load() {
  loading.value = true
  error.value = ''
  try {
    rows.value = unwrap(await listWorkflows())
  } catch (e) {
    error.value = failure(e)
  } finally {
    loading.value = false
  }
}
const selected = ref<Workflow>(),
  detailVisible = ref(false),
  runs = ref<CampaignPlanRun[]>([]),
  runsLoading = ref(false),
  runsError = ref('')
let runVersion = 0
async function showDetail(row: Workflow) {
  selected.value = row
  detailVisible.value = true
  runs.value = []
  runsError.value = ''
  runsLoading.value = true
  const version = ++runVersion
  try {
    const data = unwrap(await workflowRuns(row.id))
    if (version === runVersion) runs.value = data
  } catch (e) {
    if (version === runVersion) runsError.value = failure(e)
  } finally {
    if (version === runVersion) runsLoading.value = false
  }
}
async function pause(row: Workflow) {
  try {
    await ElMessageBox.confirm(
      '暂停后将停止后续发送，已发出的邮件无法撤回。',
      '暂停邮件活动',
    )
    const saved = unwrap(await pauseWorkflow(row.id))
    if (selected.value?.id === row.id) selected.value = saved
    await load()
    ElMessage.success('已暂停，可继续编辑')
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(failure(e))
  }
}
const analyticsVisible = ref(false),
  analyticsCampaign = ref<CampaignVO | null>(null)
let analyticsVersion = 0
async function showAnalytics(id: number) {
  const version = ++analyticsVersion
  try {
    const result = unwrap(await getCampaign(id))
    if (version === analyticsVersion) {
      analyticsCampaign.value = result
      analyticsVisible.value = true
    }
  } catch (e) {
    if (version === analyticsVersion) runsError.value = failure(e)
  }
}
onMounted(load)
</script>
<style scoped>
.schedule-error {
  color: var(--el-color-danger);
}
.workspace {
  padding: 8px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  margin-bottom: 24px;
}
h1 {
  margin: 0;
  font-size: 26px;
}
header p,
.secondary {
  color: var(--el-text-color-secondary);
}
.secondary {
  font-size: 12px;
  margin: 5px 0;
}
.toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  margin: 20px 0;
}
.toolbar a {
  margin-left: auto;
  color: var(--el-color-primary);
}
</style>
