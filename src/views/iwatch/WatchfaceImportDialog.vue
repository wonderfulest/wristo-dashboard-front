<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { inspectWatchface, uploadAsset, saveDraft, type Asset, type Draft, type WatchfaceInspection } from '@/api/iwatch'
import { buildImportedDraft, type ImportDetails } from './watchfaceImport'
const props = defineProps<{ draft: Draft; selected: string; dirty: boolean }>()
const emit = defineEmits<{ close: []; saved: [draft: Draft, seriesID: string, assets: Asset[]]; busy: [value: boolean] }>()
const file = ref<File>(), inspection = ref<WatchfaceInspection>(), error = ref(''), busy = ref(false)
const packAsset = ref<Asset>(), previewAsset = ref<Asset>()
const details = ref<ImportDetails>({ id: crypto.randomUUID(), seriesID: props.selected, name: '', subtitle: '', story: '', accessPolicy: 'free' })
const previewURL = computed(() => inspection.value ? 'data:image/png;base64,' + inspection.value.previewBase64 : '')
function setBusy(value: boolean) { busy.value = value; emit('busy', value) }
async function choose(event: Event) {
  const input = event.target as HTMLInputElement, selected = input.files?.[0]; input.value = ''
  if (!selected || busy.value) return
  file.value = undefined; inspection.value = undefined; packAsset.value = undefined; previewAsset.value = undefined; error.value = ''
  if (!/\.(zip|watchface)$/i.test(selected.name)) { error.value = '请选择 ZIP 或 watchface 文件'; return }
  if (selected.size > 50 * 1024 * 1024) { error.value = '表盘包不能超过 50 MB'; return }
  setBusy(true)
  try {
    inspection.value = await inspectWatchface(selected); file.value = selected
    if (!details.value.name) details.value.name = selected.name.replace(/\.(zip|watchface)$/i, '')
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { setBusy(false) }
}
async function submit() {
  if (busy.value || !inspection.value || !file.value) return
  if (!details.value.name.trim() || !props.draft.series.some(s => s.id === details.value.seriesID)) { error.value = '请填写款式名称并选择所属系列'; return }
  setBusy(true); error.value = ''
  try {
    // Keep the ZIP bytes unchanged; iOS delivery expects the .watchface filename.
    if (!packAsset.value) packAsset.value = await uploadAsset(new File([file.value], file.value.name.replace(/\.(zip|watchface)$/i, '.watchface'), { type: 'application/zip' }))
    if (!previewAsset.value) {
      const bytes = Uint8Array.from(atob(inspection.value.previewBase64), c => c.charCodeAt(0))
      previewAsset.value = await uploadAsset(new File([bytes], 'watchface-preview.png', { type: 'image/png' }))
    }
    const next = buildImportedDraft(props.draft, details.value, inspection.value, packAsset.value, previewAsset.value)
    const saved = await saveDraft(next)
    emit('saved', saved, details.value.seriesID, [packAsset.value, previewAsset.value])
    ElMessage.success('表盘已导入并保存为未验收草稿')
  } catch (e) { error.value = `导入未确认成功：${e instanceof Error ? e.message : String(e)}。若提示版本冲突，请关闭并重新加载核对；尚未发布到 App。` }
  finally { setBusy(false) }
}
function beforeUnload(event: BeforeUnloadEvent) { if (busy.value) { event.preventDefault(); event.returnValue = '' } }
window.addEventListener('beforeunload', beforeUnload)
onBeforeUnmount(() => { window.removeEventListener('beforeunload', beforeUnload); emit('busy', false) })
</script>
<template>
  <el-dialog :model-value="true" title="导入表盘" top="5vh" width="min(800px, 94vw)" :close-on-click-modal="false" :close-on-press-escape="!busy" :show-close="!busy" @close="emit('close')">
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <el-form label-position="top" :disabled="busy">
      <el-form-item label="表盘文件"><input aria-label="表盘文件" type="file" accept=".zip,.watchface" :disabled="busy" @change="choose" /><p>支持 ZIP / watchface，最大 50 MB。自动读取包内预览图和组件信息。</p></el-form-item>
      <p v-if="busy" role="status">正在处理，请稍候…</p>
      <div v-if="inspection" class="import-preview"><img :src="previewURL" alt="包内表盘预览" /><div><strong>{{ file?.name }}</strong><p>基础表盘：{{ inspection.baseFace }}</p><p>预览图完整缩放至 1200×1500，不裁切表盘。</p><p>组件依赖 {{ inspection.dependencies.length }} 项，实际效果需在设备上验收。</p></div></div>
      <el-form-item label="款式名称" required><el-input v-model="details.name" maxlength="120" /></el-form-item>
      <el-form-item label="所属系列" required><el-select v-model="details.seriesID" placeholder="选择系列"><el-option v-for="series in draft.series" :key="series.id" :label="series.name" :value="series.id" /></el-select><p v-if="!draft.series.length">请先关闭弹窗并新建系列。</p></el-form-item>
      <el-form-item label="简介"><el-input v-model="details.subtitle" maxlength="500" /></el-form-item>
      <el-form-item label="款式介绍"><el-input v-model="details.story" type="textarea" :rows="3" maxlength="5000" /></el-form-item>
      <el-form-item label="访问权限"><el-radio-group v-model="details.accessPolicy"><el-radio value="free">免费</el-radio><el-radio value="pro">Pro 内购</el-radio></el-radio-group></el-form-item>
      <el-table v-if="inspection?.dependencies.length" :data="inspection.dependencies" size="small"><el-table-column prop="position" label="位置" width="120" /><el-table-column prop="name" label="组件" /><el-table-column prop="bundleID" label="App 标识" min-width="200" /><el-table-column label="来源" width="90"><template #default="{ row }">{{ row.system ? '系统' : '第三方' }}</template></el-table-column></el-table>
      <p v-else-if="inspection">未识别到组件依赖。</p>
      <p>导入后保存为草稿，待确认素材授权并完成设备验收后再发布。</p><p v-if="dirty">本页已有的未保存修改会随本次导入一起保存。</p>
    </el-form>
    <template #footer><el-button :disabled="busy" @click="emit('close')">取消</el-button><el-button type="primary" :loading="busy" :disabled="!inspection || !details.name.trim() || !details.seriesID" @click="submit">导入为草稿</el-button></template>
  </el-dialog>
</template>
<style scoped>
.el-form { max-height:65vh; overflow-y:auto; padding-right:8px; }
.import-preview { display:flex; gap:24px; margin:12px 0 24px; overflow-wrap:anywhere; }.import-preview img { width:160px; height:200px; object-fit:contain; border-radius:12px; }p { color:#68766f; font-size:13px; line-height:1.6; }.el-select { width:100%; }@media(max-width:540px) { .import-preview { flex-direction:column; } }
</style>
