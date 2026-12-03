<template>
  <div>
    <MarketingWorkflowNav />
    <h2>历史活动</h2>
    <p>历史活动仅供查询。新邮件活动请从统一工作区创建。</p>
    <div class="toolbar">
      <el-input
        v-model="name"
        clearable
        placeholder="搜索活动名称"
        aria-label="搜索历史活动"
        style="width: 240px"
      /><el-button @click="search">查询</el-button
      ><el-button @click="$router.push('/marketing/campaigns')"
        >返回工作区</el-button
      >
    </div>
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
    /><el-table v-loading="loading" :data="rows"
      ><el-table-column prop="id" label="ID" width="90" /><el-table-column
        prop="name"
        label="活动名称"
      /><el-table-column prop="description" label="描述" /><el-table-column
        label="状态"
        ><template #default="{ row }">{{
          campaignStatusLabels[row.status] || row.status
        }}</template></el-table-column
      ><el-table-column label="详情"
        ><template #default="{ row }"
          ><el-button link type="primary" @click="showDetail(row)"
            >历史详情</el-button
          ></template
        ></el-table-column
      ></el-table
    ><el-pagination
      v-model:current-page="page"
      :page-size="20"
      :total="total"
      layout="prev, pager, next, total"
      @current-change="load"
    />
    <el-drawer v-model="detailVisible" title="历史活动详情" size="600px"
      ><template v-if="selected"
        ><h2>{{ selected.name }}</h2>
        <p>{{ selected.description }}</p>
        <p>
          状态：{{
            campaignStatusLabels[selected.status || ''] || selected.status
          }}
        </p>
        <el-button
          v-if="selected.status === 'DRAFT'"
          type="primary"
          :loading="copying"
          @click="copyDraft(selected)"
          >复制为新活动草稿</el-button
        >
        <el-alert
          v-if="copyError"
          :title="copyError"
          type="error"
          :closable="false"
        />
        <p v-if="selected.status === 'DRAFT'">
          复制为待确认草稿，原历史记录保留。历史活动起止日期不会作为发送时间。
        </p>
        <el-button
          @click="
            $router.push({
              path: '/marketing/push-records',
              query: { campaignId: selected.id },
            })
          "
          >查看推送记录</el-button
        ><el-button @click="analyticsVisible = true"
          >效果统计</el-button
        ></template
      ></el-drawer
    ><CampaignAnalyticsDialog
      v-model:visible="analyticsVisible"
      :campaign="selected"
    />
  </div>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getEmailTemplateById } from '@/api/email-template'
import { listCampaignItems } from '@/api/promotion-item'
import { BizErrorCode } from '@/constant/errorCode'
import { campaignStatusLabels } from '@/utils/marketingLabels'
import { getCampaignPage } from '@/api/promotion'
import {
  unwrap,
  failure,
  saveWorkflow,
  newWorkflowPayload,
} from '@/api/marketing-workflow'
import type { CampaignVO } from '@/types/promotion'
import MarketingWorkflowNav from './components/MarketingWorkflowNav.vue'
import CampaignAnalyticsDialog from './components/CampaignAnalyticsDialog.vue'
const rows = ref<CampaignVO[]>([]),
  selected = ref<CampaignVO | null>(null),
  detailVisible = ref(false),
  analyticsVisible = ref(false),
  name = ref(''),
  page = ref(1),
  total = ref(0),
  error = ref(''),
  loading = ref(false)
const router = useRouter(),
  copying = ref(false),
  copyError = ref('')
const copiedDrafts = new Map<number, number>()
async function copyDraft(campaign: CampaignVO) {
  if (copying.value || campaign.status !== 'DRAFT') return
  copying.value = true
  copyError.value = ''
  try {
    const existing = copiedDrafts.get(campaign.id)
    if (existing) {
      await router.push(`/marketing/campaigns/${existing}/edit`)
      return
    }
    const items = unwrap(await listCampaignItems(campaign.id))
    const payload = {
      ...newWorkflowPayload(),
      name: `${(campaign.name || '未命名活动').slice(0, 116)} 副本`,
      description: campaign.description || '',
      segmentId: campaign.segmentId || null,
      variables: campaign.variables || '{}',
      productIds: [...items]
        .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
        .map((item) => item.productId),
    }
    let missingTemplate = !campaign.emailTemplateId
    if (campaign.emailTemplateId) {
      try {
        const result = await getEmailTemplateById(campaign.emailTemplateId)
        if (result.code === 0 && result.data == null) missingTemplate = true
        else {
          const template = unwrap(result)
          payload.templateId = template.id
          payload.subject = template.subject || ''
          payload.contentHtml = template.contentHtml || ''
        }
      } catch (e) {
        const response = e as { code?: number; response?: { status?: number } }
        if (
          response?.code === BizErrorCode.NOT_FOUND ||
          response?.response?.status === 404
        )
          missingTemplate = true
        else throw e
      }
    }
    const draft = unwrap(await saveWorkflow({ payload }))
    copiedDrafts.set(campaign.id, draft.id)
    if (missingTemplate)
      ElMessage.warning(
        '已复制草稿，原邮件模板不存在或未设置，请重新选择模板并确认内容',
      )
    else ElMessage.success('已复制到工作台，请重新检查邮件、客群和发送安排')
    await router.push(`/marketing/campaigns/${draft.id}/edit`)
  } catch (e) {
    copyError.value = failure(e)
  } finally {
    copying.value = false
  }
}
let version = 0
function search() {
  page.value = 1
  load()
}
function showDetail(row: CampaignVO) {
  copyError.value = ''
  selected.value = row
  detailVisible.value = true
}
async function load() {
  const current = ++version
  loading.value = true
  error.value = ''
  try {
    const result = unwrap(
      await getCampaignPage({
        name: name.value,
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
onMounted(load)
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
p {
  color: var(--el-text-color-secondary);
}
</style>
