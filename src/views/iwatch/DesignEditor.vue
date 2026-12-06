<script setup lang="ts">
import { computed, ref } from 'vue'
import DesignPreview from './DesignPreview.vue'
import { uploadAsset, type Asset, type Design } from '@/api/iwatch'
const props = defineProps<{ modelValue: Design; assets: Asset[]; existing?: boolean }>()
const emit = defineEmits<{ uploaded: [asset: Asset]; busy: [value: boolean] }>()
const uploading = ref(false), error = ref(''), activeTab = ref('basic')
const assetName = (id?: string) => props.assets.find(a => a.id === id)?.filename || '未选择素材'
const packageAsset = computed(() => props.assets.find(a => a.id === props.modelValue.cms.packageAssetID))
function verificationChanged(value: unknown) {
  props.modelValue.cms.verifiedPackageSHA256 = value === true ? packageAsset.value?.sha256 : undefined
}
async function upload(event: Event, field: 'imageAssetID' | 'packageAssetID' | 'previewAssetID') {
  const input = event.target as HTMLInputElement, file = input.files?.[0]
  if (!file) return
  uploading.value = true; emit('busy', true); error.value = ''
  try {
    const asset = await uploadAsset(file)
    emit('uploaded', asset); props.modelValue.cms[field] = asset.id
    if (field === 'packageAssetID') {
      props.modelValue.cms.deviceVerified = false; props.modelValue.cms.verifiedPackageSHA256 = undefined
      props.modelValue.package = { faceID: props.modelValue.package?.faceID || crypto.randomUUID() }
    }
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { uploading.value = false; emit('busy', false); input.value = '' }
}
function packageChanged() {
  props.modelValue.cms.deviceVerified = false; props.modelValue.cms.verifiedPackageSHA256 = undefined
  if (props.modelValue.cms.packageAssetID) props.modelValue.package = { faceID: props.modelValue.package?.faceID || crypto.randomUUID() }
  else delete props.modelValue.package
}
function kindChanged() {
  if (['nativeTemplate', 'workSchedule'].includes(props.modelValue.kind) && !props.modelValue.template) props.modelValue.template = { baseFace: '', color: '', style: '', slots: [], setup: [] }
}
</script>
<template>
  <div class="editor-layout"><aside class="preview-panel"><small>APP 展示预览 · 点击放大</small><DesignPreview :design="modelValue" large /><h3>{{ modelValue.name || '未命名款式' }}</h3><p>{{ modelValue.subtitle || '填写简介后在这里预览' }}</p><el-tag :type="modelValue.cms.accessPolicy === 'pro' ? 'warning' : 'success'">{{ modelValue.cms.accessPolicy === 'pro' ? 'Pro 内购' : '免费' }}</el-tag><div class="resource-summary"><strong>资源状态</strong><p>{{ modelValue.cms.imageAssetID || modelValue.imageURL ? '✓ 已选择背景图片' : '○ 未选择背景图片' }}</p><p>{{ modelValue.cms.previewAssetID || modelValue.previewURL || modelValue.package?.previewURL ? '✓ 已选择公开预览' : '○ 未选择公开预览' }}</p><p>{{ modelValue.cms.deviceVerified ? '✓ 已记录设备验收' : '○ 待设备验收' }}</p></div><p class="preview-note">预览仅用于核对展示内容<br>实际安装效果需在手表确认</p></aside><el-form class="editor-form" label-position="top" :disabled="uploading"><el-tabs v-model="activeTab"><el-tab-pane label="基本信息" name="basic" /><el-tab-pane label="素材与文件" name="assets" /><el-tab-pane label="验收与发布" name="verification" /></el-tabs>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <div v-show="activeTab === 'basic'">
    <div class="two-columns">
      <el-form-item label="名称"><el-input v-model="modelValue.name" /></el-form-item>
      <el-form-item label="内容类型"><el-select v-model="modelValue.kind" @change="kindChanged"><el-option label="照片表盘" value="photo" /><el-option label="原生搭配指南" value="nativeTemplate" /><el-option label="工作时段组件" value="workSchedule" /></el-select></el-form-item>
      <el-form-item label="访问权限"><el-select v-model="modelValue.cms.accessPolicy"><el-option label="免费" value="free" /><el-option label="Pro 内购" value="pro" /></el-select></el-form-item>
    </div>
    <el-form-item label="简介"><el-input v-model="modelValue.subtitle" /></el-form-item>
    <el-form-item label="内容介绍"><el-input v-model="modelValue.story" type="textarea" :rows="3" /></el-form-item>
    <div class="two-columns">
      <el-form-item label="SF Symbol"><el-input v-model="modelValue.symbol" /></el-form-item>
      <el-form-item label="时间颜色"><el-select v-model="modelValue.timeColor"><el-option label="浅色文字" value="light" /><el-option label="深色文字" value="dark" /></el-select></el-form-item>
    </div>
    <el-collapse><el-collapse-item title="更多信息 · 稳定 ID" name="id"><el-form-item label="稳定 ID（创建后不要修改）"><el-input v-model="modelValue.id" :disabled="existing" /></el-form-item></el-collapse-item></el-collapse>
    </div><div v-show="activeTab === 'assets'">
    <h3>素材与文件</h3>
    <p>替换表盘包后须重新验收。文件校验通过不代表可以安装。Pro 照片需另传公开预览，不能与付费原图使用相同文件。</p>
    <el-form-item label="背景图片"><div class="asset-card"><DesignPreview v-if="modelValue.cms.imageAssetID" :design="modelValue" :assetID="modelValue.cms.imageAssetID" compact /><div v-else class="empty-image">暂无图片</div><div class="asset-controls"><p class="filename">{{ assetName(modelValue.cms.imageAssetID) }}</p>
      <el-select v-model="modelValue.cms.imageAssetID" clearable filterable placeholder="选择已上传图片"><el-option v-for="a in assets.filter(a => a.mimeType.startsWith('image/'))" :key="a.id" :label="a.filename + ' · ' + a.sha256.slice(0, 8)" :value="a.id" /></el-select>
      <input aria-label="上传背景图片" type="file" accept="image/png,image/jpeg" @change="upload($event, 'imageAssetID')" />
    </div></div></el-form-item>
    <el-form-item label="表盘文件（可选）">
      <el-select v-model="modelValue.cms.packageAssetID" clearable filterable placeholder="选择 .watchface" @change="packageChanged"><el-option v-for="a in assets.filter(a => a.filename.endsWith('.watchface'))" :key="a.id" :label="a.filename + ' · ' + a.sha256.slice(0, 8)" :value="a.id" /></el-select>
      <input aria-label="上传表盘文件" type="file" accept=".watchface" @change="upload($event, 'packageAssetID')" />
    </el-form-item>
    <el-form-item label="公开预览图（Pro 照片或表盘包必填）"><div class="asset-card"><DesignPreview v-if="modelValue.cms.previewAssetID" :design="modelValue" :assetID="modelValue.cms.previewAssetID" compact /><div v-else class="empty-image">暂无图片</div><div class="asset-controls"><p class="filename">{{ assetName(modelValue.cms.previewAssetID) }}</p>
      <el-select v-model="modelValue.cms.previewAssetID" clearable filterable><el-option v-for="a in assets.filter(a => a.mimeType.startsWith('image/'))" :key="a.id" :label="a.filename" :value="a.id" /></el-select>
      <input aria-label="上传系统预览图" type="file" accept="image/png,image/jpeg" @change="upload($event, 'previewAssetID')" />
    </div></div></el-form-item>
    <p v-if="packageAsset" class="hash">包 SHA-256：{{ packageAsset.sha256 }} · {{ packageAsset.bytes }} 字节</p>
    </div><div v-show="activeTab === 'basic'">
    <template v-if="['nativeTemplate', 'workSchedule'].includes(modelValue.kind) && modelValue.template">
      <el-divider content-position="left">系统搭配指南</el-divider>
      <el-form-item label="系统表盘名称"><el-input v-model="modelValue.template.baseFace" /></el-form-item>
      <div class="two-columns"><el-form-item label="颜色"><el-input v-model="modelValue.template.color" /></el-form-item><el-form-item label="样式"><el-input v-model="modelValue.template.style" /></el-form-item></div>
      <el-form-item label="配置步骤（每行一步）"><el-input :model-value="modelValue.template.setup.join('\n')" type="textarea" :rows="4" @update:model-value="modelValue.template!.setup = $event.split('\n').filter(Boolean)" /></el-form-item>
    </template>
    </div><div v-show="activeTab === 'verification'"><h3>验收与发布</h3><p>请基于当前文件版本记录实际验收结果。更换表盘包后须重新验收。</p>
    <el-checkbox v-model="modelValue.cms.rightsConfirmed">已确认素材可商用及分发</el-checkbox>
    <el-checkbox v-model="modelValue.cms.deviceVerified" @change="verificationChanged">已完成系统添加与手表显示验收</el-checkbox>
    <el-form-item label="验收说明（设备型号、系统版本、测试日期与结果）"><el-input v-model="modelValue.cms.verificationNotes" type="textarea" :rows="3" /></el-form-item>
    <el-form-item label="下一次发布的状态"><el-select v-model="modelValue.cms.status"><el-option label="草稿 / 从下次目录移除" value="draft" /><el-option label="纳入下一次发布" value="published" /></el-select></el-form-item>
    <p>纳入下一次发布不代表已经上线；发布整份目录后才会更新 App。</p></div>
  </el-form></div>
</template>
<style scoped>
.two-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.el-select { width: 100%; } input[type=file] { margin-top: 8px; max-width: 100%; }
p { font-size: 13px; color: #64748b; }.hash { overflow-wrap: anywhere; }
@media (max-width: 600px) { .two-columns { grid-template-columns: 1fr; } }

.editor-layout { display:grid; grid-template-columns:270px minmax(0,1fr); min-height:540px; max-height:70vh; overflow:auto; }.preview-panel { padding:24px 18px; text-align:center; background:#f5f8f6; border-right:1px solid #e4e9e6; }.preview-panel > small { display:block; color:#819087; margin-bottom:20px; }.preview-panel h3 { margin:10px 0; }.resource-summary { text-align:left; margin-top:24px; padding:15px; background:white; border:1px solid #e1e7e3; border-radius:9px; font-size:13px; }.preview-note { font-size:12px; margin-top:20px; }.editor-form { min-width:0; padding:0 24px 24px; overflow:auto; }.editor-form :deep(.el-tabs__header) { position:sticky; top:0; z-index:2; background:white; padding-top:10px; }.asset-card { width:100%; display:flex; align-items:center; gap:16px; padding:16px; border:1px solid #e1e7e3; border-radius:9px; }.asset-controls { min-width:0; flex:1; }.filename { overflow-wrap:anywhere; margin:0 0 8px; }.empty-image { width:64px; height:76px; display:grid; place-items:center; background:#f5f8f6; font-size:12px; color:#819087; flex-shrink:0; }.el-checkbox { display:flex; margin:12px 0; height:auto; }:deep(.el-checkbox__label) { white-space:normal; }.preview-panel :deep(.large .el-image),.preview-panel :deep(.large .placeholder) { width:190px; height:228px; }
@media(max-width:700px) { .editor-layout { grid-template-columns:1fr; }.preview-panel { border-right:0; }.editor-form { overflow:visible; padding:16px; } }
</style>
