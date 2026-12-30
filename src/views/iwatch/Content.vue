<script setup lang="ts">
import { nextDesignId } from './designId'
import WatchfaceImportDialog from './WatchfaceImportDialog.vue'
import PrivateReviewDialog from './PrivateReviewDialog.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { computed, watch, onMounted, onBeforeUnmount, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import DesignEditor from './DesignEditor.vue'
import DesignPreview from './DesignPreview.vue'
import { checkDraft, type CheckIssue, emptyCMS, getDraft, saveDraft, listAssets, listPublications, publishDraft, restorePublication, iwatchBaseURL, type Draft, type Asset, type Publication, type Series, type Design } from '@/api/iwatch'
import { pendingSubmissions, rejectSubmission, selectSubmission, type WatchSubmission } from '@/api/iwatch'
const submissions = ref<WatchSubmission[]>([])
const queue = ref(false)
async function openQueue() {
  busy.value = true
  try { submissions.value = await pendingSubmissions(); queue.value = true }
  catch (e) { ElMessage.error(e instanceof Error ? e.message : String(e)) }
  finally { busy.value = false }
}
async function rejectProposal(item: WatchSubmission) {
  if (busy.value) return
  const input = await ElMessageBox.prompt('请说明需要修改的内容，设计师将看到这段说明。', '驳回「' + item.name + '」', {
    inputType: 'textarea', inputValidator: value => !!value?.trim() && value.length <= 500 || '请填写 1–500 字原因',
    confirmButtonText: '确认驳回'
  }).catch(() => null)
  if (!input) return
  busy.value = true
  try {
    await rejectSubmission(item.id, input.value.trim())
    submissions.value = submissions.value.filter(row => row.id !== item.id)
    ElMessage.success('已驳回，设计师可修改后重新提交')
  } catch (e) { ElMessage.error(e instanceof Error ? e.message : String(e)) }
  finally { busy.value = false }
}
async function selectProposal(item: WatchSubmission) {
  if (dirty.value || busy.value) return
  busy.value = true
  try {
    const target = selected.value || 'studio-imports'
    const result = await selectSubmission(item.id, draft.value.revision, target)
    queue.value = false
    ElMessage.success('初审通过，请核对访问权限并完成手机验收')
    await load()
    const group = draft.value.series.find(s => s.designs.some(d => d.id === result.productId))
    selected.value = group?.id || target
    view.value = 'all'
    query.value = ''
    kindFilter.value = ''
    reviewDesign.value = group?.designs.find(d => d.id === result.productId) ?? null
  } catch (e) { ElMessage.error(e instanceof Error ? e.message : String(e)) }
  finally { busy.value = false }
}
const showImport = ref(false)
function imported(value: Draft, seriesID: string, uploaded: Asset[]) {
  draft.value = value; baseline.value = JSON.stringify(value); selected.value = seriesID
  assets.value.push(...uploaded); showImport.value = false
}
const reviewDesign = ref<Design | null>(null)
function reviewed(value: Draft) { draft.value = value; baseline.value = JSON.stringify(value) }
const draft = ref<Draft>({ revision: 0, series: [] }), assets = ref<Asset[]>([]), publications = ref<Publication[]>([])
const baseline = ref(''), ready = ref(false), busy = ref(false), error = ref(''), note = ref(''), query = ref('')
const dirty = computed(() => ready.value && JSON.stringify(draft.value) !== baseline.value)
const selected = ref(''), editor = ref<Design | null>(null), editorIndex = ref(-1), editorSeries = ref(''), uploading = ref(false)
const current = computed(() => draft.value.series.find(s => s.id === selected.value))
const view = ref('all'), kindFilter = ref(''), showRelease = ref(false), showHistory = ref(false)
const kindLabels: Record<string, string> = { photo: '照片表盘', nativeTemplate: '原生搭配指南', workSchedule: '工作时段组件' }
const pendingCount = computed(() => current.value?.designs.filter(d => !d.cms.deviceVerified).length || 0)
const includedCount = computed(() => current.value?.designs.filter(d => d.cms.status === 'published').length || 0)
const rows = computed(() => (current.value?.designs || []).filter(d =>
  `${d.name} ${d.id}`.toLowerCase().includes(query.value.trim().toLowerCase()) &&
  (!kindFilter.value || d.kind === kindFilter.value) &&
  (view.value === 'all' || (view.value === 'pending' ? !d.cms.deviceVerified : d.cms.status === 'published'))))
watch(selected, () => { query.value = ''; view.value = 'all'; kindFilter.value = '' })
async function openRelease() { showRelease.value = true; await preflight() }
const returnToRelease = ref(false)
function issueAction(issue: CheckIssue) {
  if (/Current content version requires device review|Device verification must match package/.test(issue.message)) {
    return { kind: 'review', label: '去手机验收', message: '当前内容尚未完成有效的设备验收，请在手机验收后记录通过。' }
  }
  if (/Rights confirmation required/.test(issue.message)) {
    return { kind: 'edit', label: '去确认授权', message: '尚未确认素材来源与使用授权。' }
  }
  return { kind: 'edit', label: issue.designID ? '去完善款式' : '去编辑系列', message: issue.message }
}
async function fixIssue(issue: CheckIssue) {
  if (busy.value) return
  const action = issueAction(issue)
  if (action.kind === 'review' && dirty.value) {
    busy.value = true; error.value = ''
    try {
      draft.value = await saveDraft(draft.value)
      baseline.value = JSON.stringify(draft.value)
    } catch (e) { fail(e); return } finally { busy.value = false }
  }
  const group = draft.value.series.find(s => s.id === issue.seriesID)
  const design = group?.designs.find(d => d.id === issue.designID)
  if (!group || (issue.designID && !design)) { ElMessage.warning('对应内容已变化，请重新检查'); return }
  selected.value = group.id; showRelease.value = false
  if (action.kind === 'review' && design) {
    returnToRelease.value = true
    reviewDesign.value = design
  } else if (design) editDesign(design)
  else editSeries(group)
}
async function closeReview() {
  reviewDesign.value = null
  if (returnToRelease.value) {
    returnToRelease.value = false
    await openRelease()
  }
}
const selectedCount = computed(() => draft.value.series.flatMap(s => s.designs).filter(d => d.cms?.status === 'published').length)
const seriesEditor = ref<Series | null>(null), seriesIndex = ref(-1)
const fail = (e: unknown) => { error.value = e instanceof Error ? e.message : String(e) }
const checkIssues = ref<CheckIssue[]>([]), checkPassed = ref(false)
watch(() => JSON.stringify(draft.value), () => { checkPassed.value = false; checkIssues.value = [] }, { flush: 'sync' })
function includeSeries() {
  if (!current.value || busy.value) return
  const included = current.value.designs.filter(d => !d.studioUid)
  included.forEach(d => { d.cms ||= emptyCMS(); d.cms.status = 'published' })
  ElMessage.success(`「${current.value.name}」已纳入 ${included.length} 款。Studio 投稿由作者单独发布。`)
}
async function runCheck() {
  checkPassed.value = false
  checkIssues.value = await checkDraft(draft.value)
  checkPassed.value = checkIssues.value.length === 0
  return checkPassed.value
}
async function preflight() {
  if (busy.value || editor.value || seriesEditor.value || uploading.value) return
  busy.value = true; error.value = ''
  try { await runCheck() } catch (e) { fail(e) } finally { busy.value = false }
}
async function load() {
  busy.value = true; error.value = ''
  try {
    const [d, a, p] = await Promise.all([getDraft(), listAssets(), listPublications()])
    d.series.forEach(s => s.designs.forEach(x => { x.cms ||= emptyCMS() }))
    draft.value = d; assets.value = a; publications.value = p; baseline.value = JSON.stringify(d); ready.value = true
    if (!d.series.some(s => s.id === selected.value)) selected.value = d.series[0]?.id || ''
  } catch (e) { fail(e) } finally { busy.value = false }
}
async function reload() { if (dirty.value && !await confirm('重新加载会丢弃尚未保存的修改。继续？')) return; await load() }
async function confirm(message: string) { try { await ElMessageBox.confirm(message, '确认操作', { type: 'warning' }); return true } catch { return false } }
async function save() {
  busy.value = true; error.value = ''
  try { draft.value = await saveDraft(draft.value); baseline.value = JSON.stringify(draft.value); ElMessage.success('草稿已保存，App 内容尚未变化') }
  catch (e) { fail(e) } finally { busy.value = false }
}
async function publish() {
  if (busy.value || !ready.value || editor.value || seriesEditor.value || uploading.value) return
  busy.value = true; error.value = ''
  let stage = 'save'
  try {
    if (!selectedCount.value && !await confirm('当前没有纳入发布的款式，继续将清空 App 的在线目录。确认发布空目录？')) return
    stage = 'check'
    if (!await runCheck()) return
    stage = 'save'
    if (dirty.value) {
      draft.value = await saveDraft(draft.value)
      baseline.value = JSON.stringify(draft.value)
    }
    stage = 'publish'
    const count = selectedCount.value
    const publication = await publishDraft(draft.value.revision, note.value)
    note.value = ''
    await load()
    ElMessage.success(`已发布到 App：版本 ${publication.version}，共 ${count} 款。App 回到前台或下拉刷新即可检查更新`)
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e)
    error.value = stage === 'check' ? `发布前检查失败，尚未发布：${reason}` : stage === 'save' ? `草稿保存失败，尚未发布：${reason}` : `发布未确认成功，已保存草稿保留。请重新加载核对发布记录后重试：${reason}`
  } finally { busy.value = false }
}
async function restore(p: Publication) {
  if (dirty.value) { ElMessage.warning("请先保存草稿，再恢复历史发布"); return }
  if (!await confirm(`将版本 ${p.version} 重新发布为一个新版本？当前编辑草稿不会被替换。`)) return
  busy.value = true; error.value = ''
  try { await restorePublication(p.version); await load(); ElMessage.success('已恢复历史内容并生成新版本') }
  catch (e) { fail(e) } finally { busy.value = false }
}
function editSeries(series?: Series) {
  seriesIndex.value = series ? draft.value.series.indexOf(series) : -1
  seriesEditor.value = structuredClone(series ? JSON.parse(JSON.stringify(series)) : { id: 'series-' + Date.now(), name: '', subtitle: '', story: '', symbol: 'square.grid.2x2', accent: 'blue', designs: [] })
}
function applySeries() {
  const s = seriesEditor.value
  if (!s || !s.id.trim() || !s.name.trim()) { ElMessage.error('请填写系列 ID 和名称'); return }
  if (draft.value.series.some((v, i) => v.id === s.id && i !== seriesIndex.value)) { ElMessage.error('系列 ID 重复'); return }
  if (seriesIndex.value < 0) draft.value.series.push(s); else draft.value.series[seriesIndex.value] = s
  selected.value = s.id; seriesEditor.value = null
}
function editDesign(design?: Design) {
  if (!current.value) return
  editorSeries.value = current.value.id; editorIndex.value = design ? current.value.designs.indexOf(design) : -1
  try {
    editor.value = JSON.parse(JSON.stringify(design || { id: nextDesignId(draft.value.series), name: '', subtitle: '', story: '', kind: 'photo', symbol: 'photo', cms: emptyCMS() }))
  } catch (e) { fail(e) }
}
async function applyDesign() {
  if (busy.value || uploading.value) return
  const d = editor.value, s = draft.value.series.find(s => s.id === editorSeries.value)
  if (!d || !s || !d.id.trim() || !d.name.trim()) { ElMessage.error('请填写款式 ID 和名称'); return }
  if (draft.value.series.some(group => group.designs.some((x, i) => x.id === d.id && !(group === s && i === editorIndex.value)))) { ElMessage.error('款式 ID 重复'); return }
  const next: Draft = JSON.parse(JSON.stringify(draft.value))
  const group = next.series.find(group => group.id === s.id)!
  const design: Design = JSON.parse(JSON.stringify(d))
  if (editorIndex.value < 0) group.designs.push(design); else group.designs[editorIndex.value] = design
  busy.value = true; error.value = ''
  try {
    draft.value = await saveDraft(next)
    baseline.value = JSON.stringify(draft.value)
    editor.value = null
    ElMessage.success('草稿已保存，App 内容尚未变化')
  } catch (e) { fail(e) } finally { busy.value = false }
}
async function removeDesign(d: Design) { if (current.value && await confirm(`从草稿移除「${d.name}」？下一次发布后才影响 App。`)) current.value.designs = current.value.designs.filter(x => x.id !== d.id) }
function moveSeries(offset: number) { const i = draft.value.series.findIndex(s => s.id === selected.value), j = i + offset; if (i < 0 || j < 0 || j >= draft.value.series.length) return; [draft.value.series[i], draft.value.series[j]] = [draft.value.series[j], draft.value.series[i]] }
async function importJSON(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0]; if (!file) return
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('目录不能超过 5 MB')
    const parsed = JSON.parse(await file.text()), series: Series[] = Array.isArray(parsed) ? parsed : parsed.series
    if (!Array.isArray(series) || series.some(s => !s.id || !s.name || !Array.isArray(s.designs))) throw new Error('请选择 face-series.json 或包含 series 的目录文件')
    const ids = new Set<string>()
    const normalized = series.filter(s => s.id !== 'imported').map(s => {
      if (ids.has(s.id)) throw new Error('导入文件包含重复系列 ID'); ids.add(s.id)
      return { ...s, designs: s.designs.map(d => { if (!d.id || !d.name) throw new Error('款式缺少 ID 或名称'); return { ...d, cms: emptyCMS() } }) }
    })
    if (normalized.some(s => draft.value.series.some(x => x.id === s.id))) throw new Error('存在同名系列 ID。为保护现有内容，请在系列中编辑，不重复导入。')
    draft.value.series.push(...normalized); selected.value ||= normalized[0]?.id || ''; ElMessage.success(`已导入 ${normalized.length} 个系列为未验收草稿，请保存`)
  } catch (e) { fail(e) } finally { input.value = '' }
}
function beforeUnload(event: BeforeUnloadEvent) { if (dirty.value || editor.value || seriesEditor.value) { event.preventDefault(); event.returnValue = '' } }
onBeforeRouteLeave(async () => uploading.value ? false : !(dirty.value || editor.value || seriesEditor.value) || await confirm('有未保存的内容，离开此页面？'))
onMounted(() => { load(); window.addEventListener('beforeunload', beforeUnload) })
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>
<template>
  <main class="iwatch-content" v-loading="busy">
    <el-dialog v-model="queue" title="设计审核" width="min(680px,94vw)">
      <p>新设计将进入「{{ current?.name || 'Studio 选入' }}」，更新保留原系列和访问权限。初审后核对版权并完成手机验收，再由作者在 Studio 发布上线。</p>
      <el-empty v-if="!submissions.length" description="暂无待处理投稿" />
      <div v-for="item in submissions" :key="item.id">
        <el-image v-if="item.coverUrl" :src="item.coverUrl" fit="contain" style="width:108px;height:108px" :preview-src-list="[item.coverUrl]" preview-teleported />
        <h4>{{ item.name }} · v{{ item.version }}</h4>
        <p>{{ item.displayName }}（用户 {{ item.userId }}） · {{ new Date(item.submittedAt).toLocaleString() }}</p>
        <el-button :disabled="busy || dirty" @click="selectProposal(item)">通过初审并送验</el-button>
        <el-button type="danger" plain :disabled="busy" @click="rejectProposal(item)">驳回</el-button>
      </div>
    </el-dialog>
    <header><div><h1>Apple Watch 内容</h1><p>管理系列、完善款式，准备下一次 App 内容发布。</p></div><div class="header-actions"><el-button :disabled="!ready || dirty || busy || !!editor || !!seriesEditor" @click="openQueue">设计审核</el-button><el-button :disabled="!ready || busy || !!editor || !!seriesEditor" @click="showImport = true">导入表盘</el-button><el-button :disabled="busy" @click="reload">重新加载</el-button><el-button :disabled="!ready" @click="showHistory = true">发布记录</el-button><el-button :disabled="!dirty || busy" @click="save">保存草稿</el-button><el-button type="primary" :disabled="!ready || busy" @click="openRelease">检查并发布 →</el-button></div></header>
    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="notice" />
    <el-alert v-if="dirty" title="有未保存的修改。请先保存再生成手机验收链接；保存不会更新 App。" type="warning" :closable="false" class="notice" />
    <template v-if="ready">
      <div class="draft-summary"><span>草稿版本 {{ draft.revision }} · {{ dirty ? '有未保存修改' : '已保存' }}</span><span>下次发布范围：全部系列 · {{ selectedCount }} 款</span></div>
      <div class="workspace">
        <aside><div class="series-heading"><h3>系列 <small>{{ draft.series.length }}</small></h3><el-button link type="primary" @click="editSeries()">＋ 新建</el-button></div>
          <el-empty v-if="!draft.series.length" description="新建系列或导入现有目录" :image-size="64" />
          <button v-for="s in draft.series" :key="s.id" :class="{ selected: selected === s.id }" @click="selected = s.id"><span>{{ s.name }}</span><small>{{ s.designs.length }}</small></button>
          <label class="import-label">↥ 导入目录<input type="file" accept="application/json,.json" @change="importJSON" /></label>
        </aside>
        <section>
          <template v-if="current">
            <div class="series-header"><div><h2>{{ current.name }} <small>{{ current.designs.length }} 款</small></h2><p v-if="current.subtitle">{{ current.subtitle }}</p></div><div><el-button @click="editSeries(current)">编辑系列</el-button><el-button type="primary" @click="editDesign()">＋ 新建款式</el-button></div></div>
            <el-tabs v-model="view"><el-tab-pane :label="`全部款式 ${current.designs.length}`" name="all" /><el-tab-pane :label="`待验收 ${pendingCount}`" name="pending" /><el-tab-pane :label="`纳入下次发布 ${includedCount}`" name="included" /></el-tabs>
            <div class="filter-bar"><el-input v-model="query" placeholder="搜索款式名称或 ID" clearable /><el-select v-model="kindFilter" placeholder="全部内容类型" clearable><el-option v-for="(label, value) in kindLabels" :key="value" :label="label" :value="value" /></el-select><el-button :disabled="busy || !current.designs.length" @click="includeSeries">整系列纳入发布</el-button></div>
            <el-table :data="rows" row-key="id" :empty-text="current.designs.length ? '没有符合条件的款式，请调整筛选' : '这个系列还没有款式'">
              <TableActionColumn><template #default="{ row }"><el-button link type="primary" :disabled="dirty || busy" @click="reviewDesign = row">手机验收</el-button><el-button link type="primary" @click="editDesign(row)">编辑</el-button><el-button link type="danger" @click="removeDesign(row)">从草稿移除</el-button></template></TableActionColumn>
              <el-table-column label="款式" min-width="260"><template #default="{ row }"><div class="design-cell"><DesignPreview :design="row" compact /><div><strong>{{ row.name }}</strong><small>{{ row.id }}</small>
                <a v-if="row.studioUid && row.studioTemplate" :href="'https://studio.wristo.io/apple-watch/' + encodeURIComponent(row.studioTemplate) + '?id=' + encodeURIComponent(row.studioUid)" target="_blank" rel="noopener noreferrer">Studio V{{ row.studioVersion }} · 产品 V{{ row.productVersion }}</a></div></div></template></el-table-column>
              <el-table-column label="类型 / 权限" min-width="140"><template #default="{ row }"><div>{{ row.studioTemplate || kindLabels[row.kind] || row.kind }}</div><small>{{ row.cms.accessPolicy === 'pro' ? (row.studioUid ? 'Wristo Premium' : 'Pro 内购') : '免费' }}</small></template></el-table-column>
              <el-table-column label="验收" width="120"><template #default="{ row }"><el-tag :type="row.cms.deviceVerified ? 'success' : 'warning'" effect="light">{{ row.cms.deviceVerified ? '已记录验收' : '待设备验收' }}</el-tag></template></el-table-column>
              <el-table-column label="发布方式" width="148"><template #default="{ row }">
                <el-tag v-if="row.studioUid && row.cms.status !== 'published'" type="info">{{ !row.cms.rightsConfirmed && row.cms.deviceVerified ? '待确认版权' : 'Studio 单独发布' }}</el-tag>
                <el-tag v-else :type="row.cms.status === 'published' ? 'success' : 'info'">{{ row.cms.status === 'published' ? '纳入发布' : row.keepLiveUntilApproved ? '保留线上版' : '草稿 / 移除' }}</el-tag>
              </template></el-table-column>

            </el-table>
            <div class="list-footer"><small>共 {{ rows.length }} 款 · 按目录顺序展示</small><div><small>系列排序</small><el-button text :disabled="selected === draft.series[0]?.id" @click="moveSeries(-1)">上移</el-button><el-button text :disabled="selected === draft.series[draft.series.length - 1]?.id" @click="moveSeries(1)">下移</el-button></div></div>
          </template><el-empty v-else description="选择一个系列开始管理" />
        </section>
      </div>
      <div class="release-entry"><div><h2>发布前检查</h2><p>检查素材、授权和设备验收，问题可直接定位到对应款式。</p></div><el-button :disabled="busy" @click="openRelease">检查当前草稿 →</el-button></div>
      <el-dialog v-model="showRelease" title="检查并发布 · 全部系列" width="min(780px, 94vw)" :close-on-click-modal="false"><section class="release"><el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />

        <p>发布范围：全部系列中纳入发布的 {{ selectedCount }} 款。整系列纳入只更新草稿状态，不会自动确认授权或验收。</p>
        <el-alert v-if="checkPassed" title="发布前检查通过。正式发布时仍会校验最新草稿与资源。" type="success" :closable="false" />
        <div v-if="checkIssues.length" role="alert"><p>发现 {{ checkIssues.length }} 个问题，请修正后重新检查（每款显示首个阻塞问题）：</p>
          <ul><li v-for="(issue, index) in checkIssues" :key="index"><strong>{{ issue.name }}（{{ issue.designID || issue.seriesID || '目录' }}）</strong>：{{ issueAction(issue).message }} <el-button v-if="issue.designID || issue.seriesID" link type="primary" :disabled="busy" @click="fixIssue(issue)">{{ issueAction(issue).label }} →</el-button></li></ul>
        </div><p>只发布状态为「纳入发布」且通过服务端检查的款式。点击发布会自动保存草稿。App 启动、回到前台或下拉刷新时立即检查，停留前台时每 60 秒检查新版本。</p><div class="toolbar"><el-input v-model="note" placeholder="本次发布说明" maxlength="500" /><el-button :disabled="busy || !!editor || !!seriesEditor || uploading" @click="preflight">发布前检查</el-button><el-button type="success" :loading="busy" :disabled="busy || !checkPassed || !!editor || !!seriesEditor || uploading" @click="publish">发布到 App</el-button></div><p class="endpoint">当前服务：{{ iwatchBaseURL }}</p>
      </section></el-dialog>
      <el-dialog v-model="showHistory" title="发布记录" width="min(800px, 94vw)"><p>恢复历史内容会生成新版本，不会替换当前编辑草稿。</p>        <el-table :data="publications" empty-text="还没有发布记录">
          <TableActionColumn><template #default="{ row }"><el-button link type="primary" @click="restore(row)">恢复为新版本</el-button></template></TableActionColumn><el-table-column prop="version" label="版本" width="100" /><el-table-column prop="publishedAt" label="发布时间" min-width="180" /><el-table-column prop="note" label="说明" min-width="180" /></el-table></el-dialog>
    </template>
    <PrivateReviewDialog v-if="reviewDesign" :design="reviewDesign" :revision="draft.revision" @close="closeReview" @approved="reviewed" />
    <WatchfaceImportDialog v-if="showImport" :draft="draft" :selected="selected" :dirty="dirty" @close="showImport = false" @busy="uploading = $event" @saved="imported" />
    <el-dialog :model-value="!!seriesEditor" title="系列资料" width="620px" :close-on-click-modal="false" @close="seriesEditor = null"><el-form v-if="seriesEditor" label-position="top"><el-form-item label="稳定 ID"><el-input v-model="seriesEditor.id" :disabled="seriesIndex >= 0" /></el-form-item><el-form-item label="名称"><el-input v-model="seriesEditor.name" /></el-form-item><el-form-item label="简介"><el-input v-model="seriesEditor.subtitle" /></el-form-item><el-form-item label="系列介绍"><el-input v-model="seriesEditor.story" type="textarea" /></el-form-item><el-form-item label="封面款式"><el-select v-model="seriesEditor.coverDesignID" clearable><el-option v-for="d in seriesEditor.designs" :key="d.id" :label="d.name" :value="d.id" /></el-select></el-form-item></el-form><template #footer><el-button @click="seriesEditor = null">取消</el-button><el-button type="primary" @click="applySeries">应用到草稿</el-button></template></el-dialog>
    <el-dialog :model-value="!!editor" title="款式资料与验收" width="min(1100px, 96vw)" top="4vh" class="design-dialog" :close-on-click-modal="false" :close-on-press-escape="!uploading && !busy" :show-close="!uploading && !busy" @close="editor = null"><el-alert v-if="error" :title="error" type="error" :closable="false" /><DesignEditor v-if="editor" :saving="busy" :model-value="editor" :assets="assets" :existing="editorIndex >= 0" @uploaded="assets.push($event)" @busy="uploading = $event" /><template #footer><div class="editor-footer"><small>保存当前款式及页面内其他草稿修改，不会更新 App。</small><div><el-button :disabled="uploading || busy" @click="editor = null">取消</el-button><el-button type="primary" :disabled="uploading" :loading="busy" @click="applyDesign">保存草稿</el-button></div></div></template></el-dialog>
  </main>
</template>
<style scoped>
.iwatch-content { padding: 28px; color: #24332d; --el-color-primary: #287b55; --el-color-primary-light-3: #68a384; --el-color-primary-light-9: #edf5ef; }
header,.header-actions,.series-header,.series-heading,.draft-summary,.filter-bar,.list-footer,.release-entry,.editor-footer { display:flex; align-items:center; justify-content:space-between; gap:16px; }
header { margin-bottom:22px; flex-wrap:wrap; }.header-actions { gap:0; flex-wrap:wrap; }h1 { margin:0; font-size:26px; }h2 { margin:0; font-size:18px; }h3 { font-size:14px; margin:0; }p { color:#738177; font-size:14px; line-height:1.7; margin:7px 0; }small { color:#819087; font-size:12px; }h2 small { margin-left:10px; }.notice { margin:12px 0; }
.draft-summary { padding:14px 18px; border:1px solid #dce9df; background:#edf4ef; border-radius:9px; margin:18px 0; font-size:13px; color:#4d6b59; }
.workspace { display:grid; grid-template-columns:210px minmax(0,1fr); background:white; border:1px solid #e1e7e3; border-radius:12px; overflow:hidden; }aside { padding:22px 14px; border-right:1px solid #e4e9e6; }.series-heading { padding:0 10px 18px; }aside > button { display:flex; justify-content:space-between; gap:8px; width:100%; padding:14px 12px; margin:4px 0; border:0; border-radius:8px; background:transparent; text-align:left; cursor:pointer; color:inherit; }aside > button.selected { background:#edf5ef; color:#287b55; }aside > button span { overflow-wrap:anywhere; }.import-label { display:block; border-top:1px solid #edf0ee; margin-top:22px; padding:18px 10px 0; color:#287b55; cursor:pointer; font-size:13px; }.import-label input { display:block; width:100%; margin-top:10px; font-size:11px; }
section { min-width:0; padding:24px; }.series-header { margin-bottom:18px; flex-wrap:wrap; }.filter-bar { margin:8px 0 20px; }.filter-bar .el-input { flex:1; }.filter-bar .el-select { width:180px; }.design-cell { display:flex; align-items:center; gap:14px; }.design-cell strong,.design-cell small { display:block; overflow-wrap:anywhere; }.design-cell small { margin-top:7px; }.list-footer { margin-top:18px; }.release-entry { margin-top:20px; padding:20px 24px; background:white; border:1px solid #e1e7e3; border-radius:10px; }.release { padding:0; }.toolbar { display:flex; gap:10px; flex-wrap:wrap; margin:18px 0; }.toolbar .el-input { flex:1; min-width:180px; }.endpoint { font-size:12px; overflow-wrap:anywhere; }.editor-footer { text-align:left; }.editor-footer > div { white-space:nowrap; }
:deep(.el-table th.el-table__cell) { background:#f8faf9; color:#819087; font-weight:500; }:deep(.el-table .el-table__cell) { padding:15px 0; }:deep(.design-dialog .el-dialog__body) { padding-top:0; }
@media(max-width:900px) { .iwatch-content { padding:16px; }.workspace { grid-template-columns:165px minmax(0,1fr); }.filter-bar { flex-wrap:wrap; }.filter-bar .el-input { min-width:180px; } }
@media(max-width:650px) { .workspace { grid-template-columns:1fr; }aside { border-right:0; border-bottom:1px solid #e4e9e6; }.draft-summary,.release-entry,.editor-footer { align-items:flex-start; flex-direction:column; }section { padding:16px; } }
</style>
