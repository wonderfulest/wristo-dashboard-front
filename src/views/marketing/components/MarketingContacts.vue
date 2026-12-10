<template>
  <section class="contacts">
    <div class="toolbar"><el-radio-group v-model="query.scope" @change="search"><el-radio-button value="all">全部画像</el-radio-button><el-radio-button value="registered">已注册用户</el-radio-button><el-radio-button value="external">外部联系人</el-radio-button></el-radio-group><div><el-button @click="importer?.open()">文本导入</el-button><el-button type="primary" @click="editor?.open()">新增联系人</el-button></div></div>
    <el-form class="filters" label-position="top" @submit.prevent="search">
      <el-form-item label="邮箱 / 昵称 / Instagram / 用户 ID"><el-input v-model="query.keyword" clearable placeholder="搜索联系人或用户" @keyup.enter="search" /></el-form-item>
      <el-form-item label="性别"><el-select v-model="query.gender" clearable placeholder="全部"><el-option v-for="(label, value) in genders" :key="value" :label="label" :value="value" /></el-select></el-form-item>
      <el-form-item label="获取来源"><el-input v-model="query.source" clearable placeholder="例如 Instagram" @keyup.enter="search" /></el-form-item>
      <el-form-item label="粉丝区间"><el-select v-model="query.followerRange" clearable placeholder="全部"><el-option v-for="(label, value) in followerRanges" :key="value" :label="label" :value="value" /></el-select></el-form-item>
      <el-form-item label="负责人"><el-input v-model="query.owner" clearable @keyup.enter="search" /></el-form-item>
      <el-form-item label="合作进展"><el-select v-model="query.status" clearable placeholder="全部"><el-option v-for="(label, value) in collaborationStatuses" :key="value" :label="label" :value="value" /></el-select></el-form-item>
      <div class="filter-actions"><el-checkbox v-model="query.dueOnly">仅跟进到期</el-checkbox><el-button type="primary" @click="search">查询</el-button><el-button @click="reset">重置</el-button></div>
    </el-form>
    <div class="caption">共 {{ total }} 条画像；获取来源与注册来源分别保留，外部联系人关联账号后合并展示。</div>
    <el-alert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <el-table ref="table" v-loading="loading" :data="rows" row-key="key" @sort-change="sort">
      <TableActionColumn><template #default="{ row }"><el-button size="small" @click="openRow(row)">详情</el-button><el-button v-if="row.contactId" size="small" @click="editRow(row.contactId)">编辑</el-button></template></TableActionColumn>
      <el-table-column label="用户 / 联系人" min-width="250"><template #default="{ row }"><el-button link type="primary" @click="openRow(row)">{{ row.displayName || row.instagram || '未命名' }}</el-button><div class="secondary">{{ row.email || '暂无邮箱' }}</div><el-tag size="small" :type="row.userId ? 'success' : 'info'">{{ row.userId ? '已关联 / 注册用户' : '外部联系人' }}</el-tag></template></el-table-column>
      <el-table-column label="性别" width="80"><template #default="{ row }">{{ genders[row.gender as keyof typeof genders] || '未知' }}</template></el-table-column>
      <el-table-column label="Instagram" min-width="180"><template #default="{ row }"><el-link v-if="row.instagram" type="primary" :href="`https://www.instagram.com/${encodeURIComponent(row.instagram)}/`" target="_blank" rel="noopener noreferrer">@{{ row.instagram }}</el-link><span v-else>暂无</span></template></el-table-column>
      <el-table-column label="粉丝区间" min-width="180"><template #default="{ row }">{{ followerRanges[row.followerRange as keyof typeof followerRanges] || '未知' }}<div v-if="row.followerCount != null" class="secondary">{{ row.followerCount.toLocaleString() }}</div></template></el-table-column>
      <el-table-column prop="source" label="获取来源" min-width="120" />
      <el-table-column prop="owner" label="负责人" min-width="100" />
      <el-table-column label="合作进展" min-width="140"><template #default="{ row }"><el-tag v-if="row.contactId">{{ collaborationStatuses[row.status as keyof typeof collaborationStatuses] || '未联系' }}</el-tag><span v-else>暂无</span><div v-if="row.contactId" class="secondary">{{ row.status === 'completed' ? roundLabel(row.completedCount || 1) : (row.status === 'not_contacted' && !row.completedCount ? '尚未开始合作' : roundLabel((row.completedCount || 0) + 1)) }} · 已完成 {{ row.completedCount || 0 }} 次</div></template></el-table-column>
      <el-table-column label="下次跟进" min-width="170"><template #default="{ row }">{{ row.nextFollowUpAt ? formatDateTime(row.nextFollowUpAt) : '暂无' }}</template></el-table-column>
      <el-table-column prop="userId" label="Wristo 用户 ID" min-width="140" sortable="custom" />
      <template v-if="query.scope !== 'external'">
        <el-table-column prop="purchaseCount" label="购买次数" min-width="120" sortable="custom"><template #default="{ row }">{{ row.userId ? row.purchaseCount ?? '暂无' : '暂无关联数据' }}</template></el-table-column>
        <el-table-column prop="trialCount" label="试用次数" min-width="120" sortable="custom"><template #default="{ row }">{{ row.userId ? row.trialCount ?? '暂无' : '暂无关联数据' }}</template></el-table-column>
        <el-table-column prop="lastPurchaseTime" label="最近购买" min-width="180" sortable="custom"><template #default="{ row }">{{ row.lastPurchaseTime ? formatDateTime(row.lastPurchaseTime) : '暂无' }}</template></el-table-column>
        <el-table-column label="套餐" min-width="120"><template #default="{ row }">{{ row.hasBundle === 1 ? '持有套餐' : row.hasBundle === 0 ? '未持有套餐' : '暂无' }}</template></el-table-column>
        <el-table-column prop="country" label="国家" min-width="110" />
        <el-table-column prop="watchModel" label="设备型号" min-width="150" />
        <el-table-column label="最近登录" min-width="180"><template #default="{ row }">{{ row.lastLoginTime ? formatDateTime(row.lastLoginTime) : '暂无' }}</template></el-table-column>
        <el-table-column prop="updatedAt" label="更新时间" min-width="180" sortable="custom"><template #default="{ row }">{{ row.updatedAt ? formatDateTime(row.updatedAt) : '暂无' }}</template></el-table-column>
      </template>
      <template #empty><el-empty description="暂无符合条件的画像" /></template>
    </el-table>
    <el-pagination background layout="total, sizes, prev, pager, next" :current-page="query.pageNum" :page-size="query.pageSize" :total="total" :page-sizes="[10, 20, 50, 100]" @current-change="page" @size-change="size" />
    <ContactEditor ref="editor" @saved="saved" />
    <ContactImport ref="importer" @imported="reload" />
    <ContactDetail ref="detail" @edit="editor?.open($event)" @changed="reload" @open-profile="emit('open-profile', $event)" />
  </section>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, type TableInstance } from 'element-plus'
import { formatDateTime } from '@/utils/date'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import ContactEditor from './ContactEditor.vue'
import ContactImport from './ContactImport.vue'
import ContactDetail from './ContactDetail.vue'
import { contactApi, contactError, genders, followerRanges, collaborationStatuses, type ContactQuery, type ProfileRow } from '@/api/marketing-contact'
const table = ref<TableInstance>()
const emit = defineEmits<{ 'open-profile': [id: string] }>()
const initialQuery = (): ContactQuery => ({ scope: 'all', pageNum: 1, pageSize: 20, keyword: '', gender: '', source: '', followerRange: '', owner: '', status: '', dueOnly: false })
const query = ref(initialQuery()), rows = ref<ProfileRow[]>([]), total = ref(0), loading = ref(false), errorMessage = ref('')
const editor = ref<InstanceType<typeof ContactEditor>>(), importer = ref<InstanceType<typeof ContactImport>>(), detail = ref<InstanceType<typeof ContactDetail>>()
const roundLabel = (round: number) => round <= 1 ? '首次合作' : round === 2 ? '第二次合作' : '第三次及以上'
let requestVersion = 0
async function reload() {
  const version = ++requestVersion; loading.value = true; errorMessage.value = ''
  try { const result = await contactApi.page({ ...query.value }); if (version === requestVersion) { rows.value = result.list; total.value = result.total } }
  catch (error) { if (version === requestVersion) { rows.value = []; total.value = 0; errorMessage.value = contactError(error) } }
  finally { if (version === requestVersion) loading.value = false }
}
const search = () => { query.value.pageNum = 1; reload() }
const reset = () => { query.value = initialQuery(); table.value?.clearSort(); reload() }
const sort = ({ prop, order }: { prop: string; order: string | null }) => { query.value.orderBy = order ? `${prop} ${order === 'ascending' ? 'asc' : 'desc'}` : undefined; search() }
const page = (value: number) => { query.value.pageNum = value; reload() }
const size = (value: number) => { query.value.pageSize = value; search() }
const openRow = (row: ProfileRow) => { if (row.contactId) detail.value?.open(row.contactId); else if (row.profileId) emit('open-profile', row.profileId); else ElMessage.info('该账号尚未生成行为画像，可刷新全部画像后查看') }
async function editRow(id: string) { try { editor.value?.open((await contactApi.detail(id)).contact) } catch (error) { ElMessage.error(contactError(error)) } }
async function saved(id: string) { await reload(); if (detail.value?.currentId === id) await detail.value.reload() }
onMounted(reload)
defineExpose({ reload })
</script>
<style scoped>
.contacts { display: flex; flex-direction: column; gap: 16px; }
.toolbar { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.filters { display: grid; grid-template-columns: minmax(220px, 2fr) repeat(3, minmax(150px, 1fr)); gap: 0 16px; }
.filters :deep(.el-select) { width: 100%; }.filter-actions { grid-column: span 2; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.caption, .secondary { color: var(--el-text-color-secondary); font-size: 13px; }.secondary { margin: 5px 0; overflow-wrap: anywhere; }
.el-pagination { justify-content: flex-end; overflow-x: auto; }
@media (max-width: 850px) { .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 500px) { .filters { grid-template-columns: 1fr; }.filter-actions { grid-column: auto; } }
</style>
