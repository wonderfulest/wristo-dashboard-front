<script setup lang="ts">
import { computed, ref } from 'vue'
import ImageCropDialog from './ImageCropDialog.vue'
import { loadImage, IMAGE_WIDTH, IMAGE_HEIGHT } from './imageSizing'
import DesignPreview from './DesignPreview.vue'
import AssetPicker from '@/components/common/AssetPicker.vue'
import { uploadAsset, getAssetPreview, type Asset, type Design } from '@/api/iwatch'
const props = defineProps<{ modelValue: Design; assets: Asset[]; existing?: boolean; saving?: boolean }>()
const emit = defineEmits<{ uploaded: [asset: Asset]; busy: [value: boolean] }>()
const uploading = ref(false), error = ref(''), activeTab = ref('basic')
const imageAssets = computed(() => props.assets.filter(a => a.mimeType.startsWith('image/')))
const packageAssets = computed(() => props.assets.filter(a => a.filename.toLowerCase().endsWith('.watchface')))
const uploadingField = ref('')
const packageAsset = computed(() => props.assets.find(a => a.id === props.modelValue.cms.packageAssetID))
type ImageField = 'imageAssetID' | 'previewAssetID'
const crop = ref<{ image: HTMLImageElement; filename: string; field: ImageField }>()
function setBusy(value: boolean) { uploading.value = value; emit('busy', value) }
async function prepareImage(file: File, field: ImageField, existingID?: string) {
  if (uploading.value) return
  setBusy(true); error.value = ''
  try {
    const image = await loadImage(file)
    if (image.naturalWidth === IMAGE_WIDTH && image.naturalHeight === IMAGE_HEIGHT) {
      if (existingID) props.modelValue.cms[field] = existingID
      else { const asset = await uploadAsset(file); emit('uploaded', asset); props.modelValue.cms[field] = asset.id }
      setBusy(false)
    } else crop.value = { image, filename: file.name, field }
  } catch (e) { error.value = e instanceof Error ? e.message : String(e); setBusy(false) }
}
async function selectImage(id: string | undefined, field: ImageField) {
  if (!id) { props.modelValue.cms[field] = undefined; return }
  if (uploading.value) return
  setBusy(true); error.value = ''
  try {
    const blob = await getAssetPreview(id)
    const file = new File([blob], props.assets.find(a => a.id === id)?.filename || 'image.png', { type: blob.type })
    setBusy(false); await prepareImage(file, field, id)
  } catch (e) { error.value = e instanceof Error ? e.message : String(e); setBusy(false) }
}
function cancelCrop() { crop.value = undefined; setBusy(false) }
async function cropped(file: File) {
  const field = crop.value!.field
  crop.value = undefined; setBusy(false)
  await upload(file, field)
}
async function upload(file: File, field: 'imageAssetID' | 'packageAssetID' | 'previewAssetID') {
  if (uploading.value) return
  uploadingField.value = field
  uploading.value = true; emit('busy', true); error.value = ''
  try {
    const asset = await uploadAsset(file)
    emit('uploaded', asset); props.modelValue.cms[field] = asset.id
    if (field === 'packageAssetID') {
      props.modelValue.cms.deviceVerified = false; props.modelValue.cms.verifiedPackageSHA256 = undefined
      props.modelValue.package = { faceID: props.modelValue.package?.faceID || crypto.randomUUID() }
    }
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { uploading.value = false; emit('busy', false); uploadingField.value = '' }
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
  <div class="editor-layout"><aside class="preview-panel"><small>APP 展示预览 · 点击放大</small><DesignPreview :design="modelValue" large /><h3>{{ modelValue.name || '未命名款式' }}</h3><p>{{ modelValue.subtitle || '填写简介后在这里预览' }}</p><el-tag :type="modelValue.cms.accessPolicy === 'pro' ? 'warning' : 'success'">{{ modelValue.cms.accessPolicy === 'pro' ? (modelValue.studioUid ? 'Wristo Premium' : 'Pro 内购') : '免费' }}</el-tag><div class="resource-summary"><strong>资源状态</strong><p>{{ modelValue.cms.imageAssetID || modelValue.imageURL ? '✓ 已选择背景图片' : '○ 未选择背景图片' }}</p><p>{{ modelValue.cms.previewAssetID || modelValue.previewURL || modelValue.package?.previewURL ? '✓ 已选择公开预览' : '○ 未选择公开预览' }}</p><p>{{ modelValue.cms.deviceVerified ? '✓ 已记录设备验收' : '○ 待设备验收' }}</p></div><p class="preview-note">预览仅用于核对展示内容<br>实际安装效果需在手表确认</p></aside><el-form class="editor-form" label-position="top" :disabled="uploading || saving"><el-tabs v-model="activeTab"><el-tab-pane label="基本信息" name="basic" /><el-tab-pane label="素材与文件" name="assets" /><el-tab-pane label="验收与发布" name="verification" /></el-tabs>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <div v-show="activeTab === 'basic'">
    <div class="two-columns">
      <el-form-item label="名称"><el-input v-model="modelValue.name" /></el-form-item>
      <el-form-item label="内容类型"><el-select v-model="modelValue.kind" :disabled="!!modelValue.studioUid" @change="kindChanged"><el-option label="照片表盘" value="photo" /><el-option label="原生搭配指南" value="nativeTemplate" /><el-option label="工作时段组件" value="workSchedule" /></el-select></el-form-item>
      <el-form-item label="访问权限"><el-select v-model="modelValue.cms.accessPolicy"><el-option label="免费" value="free" /><el-option :label="modelValue.studioUid ? 'Wristo Premium' : 'Pro 内购'" value="pro" /></el-select></el-form-item>
    </div>
    <el-form-item label="简介"><el-input v-model="modelValue.subtitle" /></el-form-item>
    <el-form-item label="内容介绍"><el-input v-model="modelValue.story" type="textarea" :rows="3" /></el-form-item>
    <div class="two-columns">
      <el-form-item label="SF Symbol"><el-input v-model="modelValue.symbol" /></el-form-item>
      <el-form-item label="时间颜色"><el-select v-model="modelValue.timeColor"><el-option label="浅色文字" value="light" /><el-option label="深色文字" value="dark" /></el-select></el-form-item>
    </div>
    <el-collapse><el-collapse-item title="更多信息 · 稳定 ID" name="id"><el-form-item label="表盘 ID（自动分配）"><el-input v-model="modelValue.id" disabled /></el-form-item></el-collapse-item></el-collapse>
    </div><div v-show="activeTab === 'assets'">
    <h3>素材与文件</h3>
    <p v-if="modelValue.studioUid">表盘文件与预览随 Studio 版本锁定。需要更换时，请作者重新保存并提审。</p><p v-else>替换表盘包后须重新验收。文件校验通过不代表可以安装。Pro 照片需另传公开预览，不能与付费原图使用相同文件。</p>
    <el-form-item v-if="!modelValue.studioUid" label="背景图片">
      <p>统一尺寸 1200×1500 px（4:5），PNG / JPG，最大 20 MB；尺寸不符时先裁剪。</p>
      <AssetPicker :model-value="modelValue.cms.imageAssetID" @update:model-value="selectImage($event, 'imageAssetID')" :options="imageAssets" label="背景图片" accept="image/png,image/jpeg" hint="支持 PNG、JPG，可将图片拖到此处" :disabled="uploading" :uploading="uploadingField === 'imageAssetID'" @upload="prepareImage($event, 'imageAssetID')">
        <template #preview="{ id }"><DesignPreview :design="modelValue" :assetID="id" compact /></template>
        <template #option-preview="{ option }"><DesignPreview :design="modelValue" :assetID="option.id" compact passive /></template>
      </AssetPicker>
    </el-form-item>
    <el-form-item v-if="!modelValue.studioUid" label="表盘文件（可选）">
      <AssetPicker v-model="modelValue.cms.packageAssetID" :options="packageAssets" kind="file" label="表盘文件" accept=".watchface" :disabled="uploading" :uploading="uploadingField === 'packageAssetID'" @change="packageChanged" @upload="upload($event, 'packageAssetID')" />
    </el-form-item>
    <el-form-item v-if="!modelValue.studioUid" label="公开预览图（Pro 照片或表盘包必填）">
      <p>统一尺寸 1200×1500 px（4:5），PNG / JPG，最大 20 MB；尺寸不符时先裁剪。</p>
      <AssetPicker :model-value="modelValue.cms.previewAssetID" @update:model-value="selectImage($event, 'previewAssetID')" :options="imageAssets" label="公开预览图" accept="image/png,image/jpeg" hint="支持 PNG、JPG，可将图片拖到此处" :disabled="uploading" :uploading="uploadingField === 'previewAssetID'" @upload="prepareImage($event, 'previewAssetID')">
        <template #preview="{ id }"><DesignPreview :design="modelValue" :assetID="id" compact /></template>
        <template #option-preview="{ option }"><DesignPreview :design="modelValue" :assetID="option.id" compact passive /></template>
      </AssetPicker>
    </el-form-item>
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
    <el-tag :type="modelValue.cms.deviceVerified ? 'success' : 'warning'">{{ modelValue.cms.deviceVerified ? '已记录设备验收' : '待设备验收' }}</el-tag><p>请保存草稿后，从列表「手机验收」生成链接，完成真机检查并记录验收通过。修改内容后需重新验收。</p>
    <el-form-item label="验收说明（设备型号、系统版本、测试日期与结果）"><el-input v-model="modelValue.cms.verificationNotes" readonly type="textarea" :rows="3" /></el-form-item>
    <el-form-item v-if="!modelValue.studioUid || modelValue.cms.status === 'published'" label="下一次发布的状态"><el-select v-model="modelValue.cms.status"><el-option label="草稿 / 从下次目录移除" value="draft" /><el-option label="纳入下一次发布" value="published" /></el-select></el-form-item>
    <p v-if="modelValue.studioUid">审核通过后，由作者在 Studio 发布到 iOS 的 Apple Watch 目录。</p><p v-else>发布整份目录后才会更新 App。</p></div>
  </el-form></div>
  <ImageCropDialog v-if="crop" :image="crop.image" :filename="crop.filename" @cancel="cancelCrop" @confirm="cropped" />
</template>
<style scoped>
.two-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.el-select { width: 100%; }
p { font-size: 13px; color: #64748b; }.hash { overflow-wrap: anywhere; }
@media (max-width: 600px) { .two-columns { grid-template-columns: 1fr; } }

.editor-layout { display:grid; grid-template-columns:270px minmax(0,1fr); min-height:540px; max-height:70vh; overflow:auto; }.preview-panel { padding:24px 18px; text-align:center; background:#f5f8f6; border-right:1px solid #e4e9e6; }.preview-panel > small { display:block; color:#819087; margin-bottom:20px; }.preview-panel h3 { margin:10px 0; }.resource-summary { text-align:left; margin-top:24px; padding:15px; background:white; border:1px solid #e1e7e3; border-radius:9px; font-size:13px; }.preview-note { font-size:12px; margin-top:20px; }.editor-form { min-width:0; padding:0 24px 24px; overflow:auto; }.editor-form :deep(.el-tabs__header) { position:sticky; top:0; z-index:2; background:white; padding-top:10px; }.el-checkbox { display:flex; margin:12px 0; height:auto; }:deep(.el-checkbox__label) { white-space:normal; }.preview-panel :deep(.large .el-image),.preview-panel :deep(.large .placeholder) { width:190px; height:237.5px; }
@media(max-width:700px) { .editor-layout { grid-template-columns:1fr; }.preview-panel { border-right:0; }.editor-form { overflow:visible; padding:16px; } }
</style>
