<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import DesignPreview from './DesignPreview.vue'
import PrivateReviewDialog from './PrivateReviewDialog.vue'
import { getDraft, listAssets, approveReviews, type Draft, type Design, type BatchReviewResult } from '@/api/iwatch'
const router = useRouter()
const draft = ref<Draft>({ revision: 0, series: [] })
const loading = ref(false), ready = ref(false), error = ref(''), query = ref(''), seriesID = ref('')
const reviewing = ref<Design | null>(null), details = ref<Design | null>(null)
const selected = ref<{ design: Design }[]>([]), batchOpen = ref(false), batchBusy = ref(false)
const batchDesigns = ref<Design[]>([]), batchRevision = ref(0), batchNotes = ref(''), batchError = ref('')
const skipFailures = ref(false), batchResult = ref<BatchReviewResult | null>(null)
const missingPackages = computed(() => batchDesigns.value.filter(design => !design.cms?.packageAssetID))
const table = ref<{ clearSelection: () => void }>()
watch([query, seriesID], () => { selected.value = []; table.value?.clearSelection() })
function selectionChanged(value: { design: Design }[]) { selected.value = value }
function canBatch({ design }: { design: Design }) {
  return !design.studioUid || !!design.cms?.rightsConfirmed
}
function openBatch() {
  if (!selected.value.length || selected.value.length > 100 || !selected.value.every(canBatch)
    || loading.value || reviewing.value || error.value) return
  batchDesigns.value = selected.value.map(row => row.design)
  batchRevision.value = draft.value.revision
  batchNotes.value = ''; batchError.value = ''; skipFailures.value = false; batchResult.value = null; batchOpen.value = true
}
async function approveBatch() {
  if (batchBusy.value || !batchOpen.value || !batchNotes.value.trim() || batchResult.value) return
  batchBusy.value = true; batchError.value = ''
  try {
    const value = await approveReviews(batchRevision.value, batchDesigns.value.map(design => design.id), batchNotes.value.trim(), skipFailures.value)
    approved(value); batchResult.value = value
    if (!value.failed.length) batchOpen.value = false
    if (value.approvedDesignIDs.length) ElMessage.success(`已记录 ${value.approvedDesignIDs.length} 款验收通过，尚未发布到 App`)
  } catch (e) { batchError.value = e instanceof Error ? e.message : String(e) }
  finally { batchBusy.value = false }
}
const kinds: Record<string, string> = { photo: '照片表盘', nativeTemplate: '原生搭配指南', workSchedule: '工作时段组件' }
const pending = computed(() => draft.value.series.flatMap(series => series.designs
  .filter(design => !design.cms?.deviceVerified || !canBatch({ design }))
  .map(design => ({ design, seriesID: series.id, seriesName: series.name }))))
const rows = computed(() => pending.value.filter(row => (!seriesID.value || row.seriesID === seriesID.value)
  && `${row.design.name} ${row.design.id} ${row.seriesName}`.toLowerCase().includes(query.value.trim().toLowerCase())))
async function load() {
  if (loading.value || reviewing.value || batchOpen.value) return
  loading.value = true; error.value = ''
  try {
    const [value] = await Promise.all([getDraft(), listAssets()])
    draft.value = value; ready.value = true; selected.value = []; table.value?.clearSelection()
    if (seriesID.value && !value.series.some(series => series.id === seriesID.value)) seriesID.value = ''
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { loading.value = false }
}
function approved(value: Draft) { draft.value = value; reviewing.value = null; selected.value = []; table.value?.clearSelection() }
onMounted(load)
</script>
<template>
  <main class="review-queue" v-loading="loading">
    <header><div><h1>新设计待验收 <span v-if="ready">{{ pending.length }}</span></h1><p>集中检查全部系列的新设计及修改后需要重新验收的款式。</p></div><div class="actions"><el-button :disabled="loading || !!reviewing || batchOpen" @click="load">刷新列表</el-button><el-button @click="router.push('/iwatch/content')">管理内容</el-button></div></header>
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <section v-if="ready">
      <div class="filters"><el-input v-model="query" placeholder="搜索名称、设计 ID 或系列" aria-label="搜索待验收设计" clearable /><el-select v-model="seriesID" placeholder="全部系列" aria-label="筛选系列" clearable><el-option v-for="series in draft.series" :key="series.id" :label="series.name" :value="series.id" /></el-select><small>共 {{ rows.length }} 款待验收</small></div>
      <div class="batch-actions"><el-button type="primary" :disabled="!selected.length || selected.length > 100 || loading || !!reviewing || !!error" @click="openBatch">批量验收通过<span v-if="selected.length">（{{ selected.length }}）</span></el-button><small>勾选设计，表头可全选当前筛选结果；每批最多 100 款。</small></div>
      <el-table ref="table" :data="rows" @selection-change="selectionChanged" row-key="design.id" :empty-text="pending.length ? '没有匹配的设计，请调整筛选条件' : '暂无待验收设计，当前款式均已记录验收'">
        <TableActionColumn><template #default="{ row }"><el-button link type="primary" @click="details = row.design">查看素材</el-button><el-button link type="primary" :disabled="loading || !!error" @click="reviewing = row.design">手机验收</el-button></template></TableActionColumn>
        <el-table-column type="selection" :selectable="canBatch" width="48" />
        <el-table-column label="设计" min-width="260"><template #default="{ row }"><div class="design"><DesignPreview :design="row.design" compact /><div><strong>{{ row.design.name }}</strong><small>{{ row.design.id }}</small></div></div></template></el-table-column>
        <el-table-column prop="seriesName" label="系列" min-width="140" />
        <el-table-column label="类型" min-width="140"><template #default="{ row }">{{ kinds[row.design.kind] || row.design.kind }}</template></el-table-column>
        <el-table-column label="表盘文件" min-width="160"><template #default="{ row }"><el-tag :type="row.design.cms?.packageAssetID ? 'success' : 'danger'" effect="plain">{{ row.design.cms?.packageAssetID ? '已配置' : '缺少 .watchface 文件' }}</el-tag></template></el-table-column>
        <el-table-column label="状态" width="130"><template #default><el-tag type="warning" effect="plain">待设备验收</el-tag></template></el-table-column>

      </el-table>
      <p class="note">Studio 设计未确认素材授权时，请单独点击「手机验收」。审核通过后由作者在 Studio 发布。</p>
    </section>
    <el-dialog :model-value="!!details" title="设计素材" width="min(740px, 94vw)" @close="details = null">
      <template v-if="details"><h3>{{ details.name }}</h3><p>{{ details.subtitle }}</p><div class="materials"><div><h4>公开预览</h4><DesignPreview v-if="details.cms?.previewAssetID || details.previewURL || details.package?.previewURL" :design="{ ...details, imageURL: undefined, cms: { ...details.cms, imageAssetID: undefined } }" large /><el-empty v-else description="尚未配置公开预览" :image-size="60" /></div><div><h4>背景图片</h4><DesignPreview v-if="details.cms?.imageAssetID || details.imageURL" :design="{ ...details, previewURL: undefined, package: undefined, cms: { ...details.cms, previewAssetID: undefined } }" :assetID="details.cms?.imageAssetID" large /><el-empty v-else description="尚未配置背景图片" :image-size="60" /></div></div><p>表盘包：{{ details.cms?.packageAssetID || details.package ? '已配置，可通过手机验收查看' : '未配置' }}</p><p v-if="details.story">{{ details.story }}</p></template>
      <template #footer><el-button @click="details = null">关闭</el-button><el-button type="primary" :disabled="loading || !!error" @click="reviewing = details; details = null">发起手机验收</el-button></template>
    </el-dialog>
    <el-dialog v-model="batchOpen" title="批量验收通过" width="min(620px, 94vw)" :close-on-click-modal="false" :show-close="!batchBusy" :close-on-press-escape="!batchBusy">
      <p>将检查以下 {{ batchDesigns.length }} 款设计。只有具备有效 .watchface 文件的设计才能通过验收，通过后移出待验收列表，不会自动发布到 App。</p>
      <div class="batch-designs"><el-tag v-for="design in batchDesigns" :key="design.id">{{ design.name }} · {{ design.id }}</el-tag></div>
      <el-alert v-if="missingPackages.length && !batchResult" type="warning" :closable="false" show-icon title="以下设计缺少 .watchface 文件，不能验收通过"><p v-for="design in missingPackages" :key="design.id">{{ design.name }} · {{ design.id }}</p></el-alert>
      <el-checkbox v-model="skipFailures" :disabled="batchBusy || !!batchResult">跳过失败项，只记录符合条件的设计</el-checkbox>
      <p>请确认这些设计已在设备上完成核对，填写适用于全部所选设计的设备型号、系统版本、日期和实际结果。</p>
      <el-input v-model="batchNotes" type="textarea" :rows="4" maxlength="2000" show-word-limit :disabled="batchBusy || !!batchResult" aria-label="批量验收记录" placeholder="设备型号、iOS / watchOS 版本、验收日期、实际结果" />
      <el-alert v-if="batchError" :title="batchError" type="error" :closable="false" show-icon />
      <template v-if="batchResult">
        <el-alert :title="`验收完成：通过 ${batchResult.approvedDesignIDs.length} 款，失败 ${batchResult.failed.length} 款`" :type="batchResult.failed.length ? 'warning' : 'success'" :closable="false" />
        <el-table v-if="batchResult.failed.length" :data="batchResult.failed" max-height="260">
          <el-table-column prop="designID" label="设计 ID" width="110" /><el-table-column prop="name" label="名称" width="120" /><el-table-column prop="message" label="失败原因" />
        </el-table>
        <p v-if="batchResult.failed.length">失败项保留在待验收列表，修正后可重新选择验收。</p>
      </template>
      <template #footer><el-button :disabled="batchBusy" @click="batchOpen = false">{{ batchResult ? '关闭' : '取消' }}</el-button><el-button v-if="!batchResult" type="primary" :loading="batchBusy" :disabled="batchBusy || !batchNotes.trim()" @click="approveBatch">确认验收 {{ batchDesigns.length }} 款</el-button></template>
    </el-dialog>
    <PrivateReviewDialog v-if="reviewing" :design="reviewing" :revision="draft.revision" @close="reviewing = null" @approved="approved" />
  </main>
</template>
<style scoped>
.batch-actions { display:flex; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px; }.batch-designs { display:flex; flex-wrap:wrap; gap:8px; max-height:180px; overflow:auto; }
.review-queue { padding:28px; color:#24332d; --el-color-primary:#287b55; --el-color-primary-light-9:#edf5ef; }
header { display:flex; align-items:center; justify-content:space-between; gap:20px; margin-bottom:24px; }h1 { font-size:24px; margin:0; }h1 span { font-size:15px; font-weight:500; margin-left:10px; color:#819087; }p,small { color:#748379; font-size:13px; line-height:1.7; }.actions { display:flex; flex-shrink:0; }section { padding:24px; background:white; border:1px solid #e1e7e3; border-radius:10px; margin-top:16px; }.filters { display:flex; align-items:center; gap:12px; margin-bottom:20px; }.filters .el-input { max-width:340px; }.filters .el-select { width:200px; }.filters small { margin-left:auto; white-space:nowrap; }.design { display:flex; align-items:center; gap:16px; }.design small { display:block; margin-top:6px; overflow-wrap:anywhere; }.note { margin:18px 0 0; }.materials { display:grid; grid-template-columns:1fr 1fr; gap:24px; text-align:center; }.materials h4 { font-size:13px; font-weight:500; color:#748379; }:deep(.el-table th.el-table__cell) { background:#f8faf9; }:deep(.el-table .el-table__cell) { padding:16px 0; }
@media(max-width:700px) { .review-queue { padding:16px; }header,.filters { flex-wrap:wrap; }section { padding:16px; }.filters .el-input { max-width:none; }.filters small { margin-left:0; }.materials { grid-template-columns:1fr; } }
</style>
