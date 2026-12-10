<template>
  <div>
    <el-button @click="$router.push('/marketing/campaigns/history')"
      >返回历史活动</el-button
    >
    <h2>活动 #{{ campaignId }} · 推送记录</h2>
    <p>此处仅查询投递结果。新建、编辑及启动发送请使用邮件工作区。</p>
    <div class="toolbar">
      <el-select
        v-model="status"
        clearable
        placeholder="全部状态"
        style="width: 180px"
        ><el-option
          v-for="s in statuses"
          :key="s"
          :value="s"
          :label="pushStatusLabels[s]" /></el-select
      ><el-button @click="search">查询</el-button>
    </div>
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
    /><el-table v-loading="loading" :data="rows"
      ><el-table-column prop="id" label="记录 ID" width="100" /><el-table-column
        prop="email"
        label="收件邮箱"
        min-width="220"
      /><el-table-column prop="channel" label="渠道" /><el-table-column
        label="状态"
        min-width="180"
        ><template #default="{ row }">{{
          row.delivered ? '已投递' : pushStatusLabels[row.status] || row.status || '—'
        }}</template></el-table-column
      ><el-table-column label="开始时间"
        ><template #default="{ row }">{{
          displayDate(row.startedAt)
        }}</template></el-table-column
      ><el-table-column label="结束时间"
        ><template #default="{ row }">{{
          displayDate(row.finishedAt)
        }}</template></el-table-column
      ><el-table-column label="详情"
        ><template #default="{ row }"
          ><el-button link @click="showDetail(row)">查看</el-button></template
        ></el-table-column
      ></el-table
    ><el-pagination
      v-model:current-page="page"
      :page-size="20"
      :total="total"
      layout="prev,pager,next,total"
      @current-change="load"
    /><el-dialog v-model="visible" title="推送详情" width="min(700px,95vw)"
      ><template v-if="selected"
        ><el-descriptions :column="1" border
          ><el-descriptions-item label="收件邮箱">{{
            selected.email || '—'
          }}</el-descriptions-item
          ><el-descriptions-item label="渠道">{{
            selected.channel || '—'
          }}</el-descriptions-item
          ><el-descriptions-item label="状态">{{
            selected.delivered ? '已投递' : pushStatusLabels[selected.status || ''] || selected.status || '—'
          }}</el-descriptions-item
          ><el-descriptions-item v-if="selected.exclusionReason" label="排除原因">{{ exclusionLabels[selected.exclusionReason] || selected.exclusionReason }}</el-descriptions-item
          ><el-descriptions-item label="开始时间">{{
            displayDate(selected.startedAt)
          }}</el-descriptions-item
          ><el-descriptions-item label="结束时间">{{
            displayDate(selected.finishedAt)
          }}</el-descriptions-item
          ><el-descriptions-item label="记录 ID">{{
            selected.id
          }}</el-descriptions-item></el-descriptions
        ><el-collapse
          ><el-collapse-item title="高级信息 · 模板变量与关联 ID"
            ><p>
              模板 #{{ selected.templateId || '—' }} · {{ selected.contactId ? '联系人 #' + selected.contactId : '用户 #' + (selected.userId ?? '—') }}
            </p>
            <pre>{{ prettyVariables(selected.variables) }}</pre>
          </el-collapse-item></el-collapse
        ></template
      ></el-dialog
    >
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { pushStatusLabels, exclusionLabels, displayDate } from '@/utils/marketingLabels'
function prettyVariables(value?: string) {
  try {
    return JSON.stringify(JSON.parse(value || '{}'), null, 2)
  } catch {
    return value || '无变量'
  }
}
import { useRoute } from 'vue-router'
import { getCampaignPushPage } from '@/api/campaign-push'
import { unwrap, failure } from '@/api/marketing-workflow'
import type { CampaignPushVO, CampaignPushStatus } from '@/types/promotion'
const route = useRoute(),
  campaignId = computed(() => Number(route.query.campaignId)),
  rows = ref<CampaignPushVO[]>([]),
  selected = ref<CampaignPushVO>(),
  visible = ref(false),
  page = ref(1),
  total = ref(0),
  status = ref<CampaignPushStatus>(),
  loading = ref(false),
  error = ref('')
const statuses = Object.keys(pushStatusLabels)
let version = 0
function search() {
  page.value = 1
  load()
}
function showDetail(row: CampaignPushVO) {
  selected.value = row
  visible.value = true
}
async function load() {
  if (!campaignId.value) return
  const current = ++version
  loading.value = true
  error.value = ''
  try {
    const result = unwrap(
      await getCampaignPushPage({
        campaignId: campaignId.value,
        status: status.value,
        pageNum: page.value,
        pageSize: 20,
        orderBy: 'createdAt desc',
      }),
    )
    if (current === version) {
      rows.value = result.list
      total.value = result.total
    }
  } catch (e) {
    if (current === version) error.value = failure(e)
  } finally {
    if (current === version) loading.value = false
  }
}
watch(
  campaignId,
  () => {
    page.value = 1
    load()
  },
  { immediate: true },
)
</script>
<style scoped>
.toolbar {
  display: flex;
  gap: 12px;
  margin: 20px 0;
}
.el-pagination {
  margin-top: 20px;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
p {
  color: var(--el-text-color-secondary);
}
</style>
