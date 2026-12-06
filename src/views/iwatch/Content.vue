<script setup lang="ts">
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import DesignEditor from './DesignEditor.vue'
import DesignPreview from './DesignPreview.vue'
import { emptyCMS, getDraft, saveDraft, listAssets, listPublications, publishDraft, restorePublication, iwatchBaseURL, type Draft, type Asset, type Publication, type Series, type Design } from '@/api/iwatch'
const draft = ref<Draft>({ revision: 0, series: [] }), assets = ref<Asset[]>([]), publications = ref<Publication[]>([])
const baseline = ref(''), ready = ref(false), busy = ref(false), error = ref(''), note = ref(''), query = ref('')
const dirty = computed(() => ready.value && JSON.stringify(draft.value) !== baseline.value)
const selected = ref(''), editor = ref<Design | null>(null), editorIndex = ref(-1), editorSeries = ref(''), uploading = ref(false)
const current = computed(() => draft.value.series.find(s => s.id === selected.value))
const rows = computed(() => (current.value?.designs || []).filter(d => `${d.name} ${d.id}`.toLowerCase().includes(query.value.toLowerCase())))
const selectedCount = computed(() => draft.value.series.flatMap(s => s.designs).filter(d => d.cms?.status === 'published').length)
const seriesEditor = ref<Series | null>(null), seriesIndex = ref(-1)
const fail = (e: unknown) => { error.value = e instanceof Error ? e.message : String(e) }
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
    error.value = stage === 'save' ? `草稿保存失败，尚未发布：${reason}` : `发布未确认成功，已保存草稿保留。请重新加载核对发布记录后重试：${reason}`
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
  editor.value = JSON.parse(JSON.stringify(design || { id: 'design-' + Date.now(), name: '', subtitle: '', story: '', kind: 'photo', symbol: 'photo', cms: emptyCMS() }))
}
function applyDesign() {
  const d = editor.value, s = draft.value.series.find(s => s.id === editorSeries.value)
  if (!d || !s || !d.id.trim() || !d.name.trim()) { ElMessage.error('请填写款式 ID 和名称'); return }
  if (draft.value.series.some(group => group.designs.some((x, i) => x.id === d.id && !(group === s && i === editorIndex.value)))) { ElMessage.error('款式 ID 重复'); return }
  if (editorIndex.value < 0) s.designs.push(d); else s.designs[editorIndex.value] = d
  editor.value = null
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
onBeforeRouteLeave(async () => !(dirty.value || editor.value || seriesEditor.value) || await confirm('有未保存的内容，离开此页面？'))
onMounted(() => { load(); window.addEventListener('beforeunload', beforeUnload) })
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>
<template>
  <main class="iwatch-content" v-loading="busy">
    <header><div><h1>Apple Watch 内容</h1><p>维护系列与表盘，验收后发布。草稿保存不会更新 App。</p></div><el-button @click="reload">重新加载</el-button></header>
    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="notice" />
    <el-alert v-if="dirty" title="有未保存的修改，点击「发布到 App」会自动保存并发布。" type="warning" :closable="false" class="notice" />
    <template v-if="ready">
      <div class="toolbar"><el-button type="primary" :disabled="!dirty" @click="save">保存草稿</el-button><el-button @click="editSeries()">新建系列</el-button><label class="import-label">导入现有目录 JSON<input type="file" accept="application/json,.json" @change="importJSON" /></label><span>草稿版本 {{ draft.revision }} · 待发布 {{ selectedCount }} 款</span></div>
      <div class="workspace">
        <aside><h3>系列</h3><el-empty v-if="!draft.series.length" description="新建系列或导入现有目录" :image-size="64" /><button v-for="s in draft.series" :key="s.id" :class="{ selected: selected === s.id }" @click="selected = s.id">{{ s.name }} <small>{{ s.designs.length }}</small></button></aside>
        <section>
          <template v-if="current">
            <div class="toolbar"><h2>{{ current.name }}</h2><el-button @click="editSeries(current)">编辑系列</el-button><el-button @click="moveSeries(-1)">上移</el-button><el-button @click="moveSeries(1)">下移</el-button><el-button type="primary" @click="editDesign()">新建款式</el-button></div>
            <el-input v-model="query" placeholder="搜索名称或 ID" clearable class="search" />
            <el-table :data="rows" row-key="id" empty-text="这个系列还没有款式">
              <TableActionColumn><template #default="{ row }"><el-button link type="primary" @click="editDesign(row)">编辑</el-button><el-button link type="danger" @click="removeDesign(row)">移除</el-button></template></TableActionColumn>
              <el-table-column label="效果图" width="160"><template #default="{ row }"><DesignPreview :design="row" /></template></el-table-column>
              <el-table-column prop="name" label="款式" min-width="150" /><el-table-column prop="kind" label="类型" width="140" />
              <el-table-column label="访问" width="80"><template #default="{ row }">{{ row.cms.accessPolicy === 'pro' ? 'Pro' : '免费' }}</template></el-table-column>
              <el-table-column label="下一次发布" width="130"><template #default="{ row }"><el-tag :type="row.cms.status === 'published' ? 'success' : 'info'">{{ row.cms.status === 'published' ? '纳入发布' : '草稿 / 下架' }}</el-tag></template></el-table-column>
              <el-table-column label="验收" width="130"><template #default="{ row }">{{ row.cms.deviceVerified ? '已记录验收' : '待验收' }}</template></el-table-column>
            </el-table>
          </template><el-empty v-else description="选择一个系列开始管理" />
        </section>
      </div>
      <section class="release"><h2>发布目录</h2><p>只发布状态为「纳入发布」且通过服务端检查的款式。点击发布会自动保存草稿。App 启动、回到前台或下拉刷新时立即检查，停留前台时每 60 秒检查新版本。</p><div class="toolbar"><el-input v-model="note" placeholder="本次发布说明" maxlength="500" /><el-button type="success" :loading="busy" :disabled="busy || !!editor || !!seriesEditor || uploading" @click="publish">发布到 App</el-button></div><p class="endpoint">当前服务：{{ iwatchBaseURL }}</p>
        <el-table :data="publications" empty-text="还没有发布记录">
          <TableActionColumn><template #default="{ row }"><el-button link type="primary" @click="restore(row)">恢复为新版本</el-button></template></TableActionColumn><el-table-column prop="version" label="版本" width="100" /><el-table-column prop="publishedAt" label="发布时间" min-width="180" /><el-table-column prop="note" label="说明" min-width="180" /></el-table>
      </section>
    </template>
    <el-dialog :model-value="!!seriesEditor" title="系列资料" width="620px" :close-on-click-modal="false" @close="seriesEditor = null"><el-form v-if="seriesEditor" label-position="top"><el-form-item label="稳定 ID"><el-input v-model="seriesEditor.id" :disabled="seriesIndex >= 0" /></el-form-item><el-form-item label="名称"><el-input v-model="seriesEditor.name" /></el-form-item><el-form-item label="简介"><el-input v-model="seriesEditor.subtitle" /></el-form-item><el-form-item label="系列介绍"><el-input v-model="seriesEditor.story" type="textarea" /></el-form-item><el-form-item label="封面款式"><el-select v-model="seriesEditor.coverDesignID" clearable><el-option v-for="d in seriesEditor.designs" :key="d.id" :label="d.name" :value="d.id" /></el-select></el-form-item></el-form><template #footer><el-button @click="seriesEditor = null">取消</el-button><el-button type="primary" @click="applySeries">应用到草稿</el-button></template></el-dialog>
    <el-dialog :model-value="!!editor" title="款式资料与验收" width="760px" :close-on-click-modal="false" :close-on-press-escape="!uploading" :show-close="!uploading" @close="editor = null"><DesignEditor v-if="editor" :model-value="editor" :assets="assets" @uploaded="assets.push($event)" @busy="uploading = $event" /><template #footer><el-button :disabled="uploading" @click="editor = null">取消</el-button><el-button type="primary" :disabled="uploading" @click="applyDesign">应用到草稿</el-button></template></el-dialog>
  </main>
</template>
<style scoped>
.iwatch-content { padding: 24px; color: #172b4d; } header,.toolbar { display:flex; align-items:center; gap:12px; flex-wrap:wrap; } header { justify-content:space-between; } h1 { margin:0; font-size:24px; } h2 { font-size:18px; } p { color:#64748b; font-size:14px; } .notice { margin:12px 0; } .toolbar { margin:16px 0; } .toolbar span { color:#64748b; font-size:13px; }.import-label { cursor:pointer; font-size:14px; color:#2563eb; }.import-label input { display:block; max-width:230px; font-size:12px; }.workspace { display:grid; grid-template-columns:200px minmax(0,1fr); border:1px solid #e2e8f0; border-radius:8px; background:white; } aside { padding:16px; border-right:1px solid #e2e8f0; } aside button { display:block; width:100%; padding:12px; border:0; border-radius:6px; background:transparent; text-align:left; cursor:pointer; } aside button.selected { background:#eff6ff; color:#2563eb; } aside small { float:right; } section { min-width:0; padding:20px; }.search { max-width:360px; margin-bottom:12px; }.release { margin-top:24px; background:white; border:1px solid #e2e8f0; border-radius:8px; }.release .el-input { flex:1; min-width:200px; }.endpoint { font-size:12px; overflow-wrap:anywhere; } @media(max-width:800px) { .workspace { grid-template-columns:1fr; } aside { border-right:0; border-bottom:1px solid #e2e8f0; }.iwatch-content { padding:12px; } }
</style>
