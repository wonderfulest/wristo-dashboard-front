<script setup lang="ts">
import { computed, ref } from 'vue'
import DesignPreview from './DesignPreview.vue'
import { uploadAsset, type Asset, type Design } from '@/api/iwatch'
const props = defineProps<{ modelValue: Design; assets: Asset[] }>()
const emit = defineEmits<{ uploaded: [asset: Asset]; busy: [value: boolean] }>()
const uploading = ref(false), error = ref('')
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
  <el-form label-position="top" :disabled="uploading">
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <div class="two-columns">
      <el-form-item label="稳定 ID（创建后不要修改）"><el-input v-model="modelValue.id" /></el-form-item>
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
    <el-divider content-position="left">效果图预览</el-divider>
    <DesignPreview :design="modelValue" large />
    <el-divider content-position="left">上传与版本</el-divider>
    <p>替换表盘包后须重新验收。文件校验通过不代表可以安装。Pro 照片需另传公开预览，不能与付费原图使用相同文件。</p>
    <el-form-item label="背景图片">
      <el-select v-model="modelValue.cms.imageAssetID" clearable filterable placeholder="选择已上传图片"><el-option v-for="a in assets.filter(a => a.mimeType.startsWith('image/'))" :key="a.id" :label="a.filename + ' · ' + a.sha256.slice(0, 8)" :value="a.id" /></el-select>
      <input aria-label="上传背景图片" type="file" accept="image/png,image/jpeg" @change="upload($event, 'imageAssetID')" />
    </el-form-item>
    <el-form-item label="表盘文件（可选）">
      <el-select v-model="modelValue.cms.packageAssetID" clearable filterable placeholder="选择 .watchface" @change="packageChanged"><el-option v-for="a in assets.filter(a => a.filename.endsWith('.watchface'))" :key="a.id" :label="a.filename + ' · ' + a.sha256.slice(0, 8)" :value="a.id" /></el-select>
      <input aria-label="上传表盘文件" type="file" accept=".watchface" @change="upload($event, 'packageAssetID')" />
    </el-form-item>
    <el-form-item label="公开预览图（Pro 照片或表盘包必填）">
      <el-select v-model="modelValue.cms.previewAssetID" clearable filterable><el-option v-for="a in assets.filter(a => a.mimeType.startsWith('image/'))" :key="a.id" :label="a.filename" :value="a.id" /></el-select>
      <input aria-label="上传系统预览图" type="file" accept="image/png,image/jpeg" @change="upload($event, 'previewAssetID')" />
    </el-form-item>
    <p v-if="packageAsset" class="hash">包 SHA-256：{{ packageAsset.sha256 }} · {{ packageAsset.bytes }} 字节</p>
    <template v-if="['nativeTemplate', 'workSchedule'].includes(modelValue.kind) && modelValue.template">
      <el-divider content-position="left">系统搭配指南</el-divider>
      <el-form-item label="系统表盘名称"><el-input v-model="modelValue.template.baseFace" /></el-form-item>
      <div class="two-columns"><el-form-item label="颜色"><el-input v-model="modelValue.template.color" /></el-form-item><el-form-item label="样式"><el-input v-model="modelValue.template.style" /></el-form-item></div>
      <el-form-item label="配置步骤（每行一步）"><el-input :model-value="modelValue.template.setup.join('\n')" type="textarea" :rows="4" @update:model-value="modelValue.template!.setup = $event.split('\n').filter(Boolean)" /></el-form-item>
    </template>
    <el-divider content-position="left">验收与发布</el-divider>
    <el-checkbox v-model="modelValue.cms.rightsConfirmed">已确认素材可商用及分发</el-checkbox>
    <el-checkbox v-model="modelValue.cms.deviceVerified" @change="verificationChanged">已完成系统添加与手表显示验收</el-checkbox>
    <el-form-item label="验收说明（设备型号、系统版本、测试日期与结果）"><el-input v-model="modelValue.cms.verificationNotes" type="textarea" :rows="3" /></el-form-item>
    <el-form-item label="下一次发布的状态"><el-select v-model="modelValue.cms.status"><el-option label="草稿 / 从下次目录移除" value="draft" /><el-option label="纳入下一次发布" value="published" /></el-select></el-form-item>
  </el-form>
</template>
<style scoped>
.two-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.el-select { width: 100%; } input[type=file] { margin-top: 8px; max-width: 100%; }
p { font-size: 13px; color: #64748b; }.hash { overflow-wrap: anywhere; }
@media (max-width: 600px) { .two-columns { grid-template-columns: 1fr; } }
</style>
