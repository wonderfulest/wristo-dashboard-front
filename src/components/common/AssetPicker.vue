<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'

export interface AssetOption { id: string; filename: string; bytes?: number }
const props = withDefaults(defineProps<{
  modelValue?: string
  options: AssetOption[]
  kind?: 'image' | 'file'
  accept: string
  disabled?: boolean
  uploading?: boolean
  label: string
  hint?: string
}>(), { kind: 'image' })
const emit = defineEmits<{
  'update:modelValue': [value: string | undefined]
  change: [value: string | undefined]
  upload: [file: File]
}>()
const input = ref<HTMLInputElement>(), libraryOpen = ref(false), query = ref(''), dragging = ref(false)
const selected = computed(() => props.options.find(item => item.id === props.modelValue))
const locked = computed(() => props.disabled || props.uploading)
const filtered = computed(() => props.options.filter(item => item.filename.toLowerCase().includes(query.value.toLowerCase())))
function size(bytes?: number) { return bytes == null ? '' : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB` }
function choose(id?: string) {
  if (locked.value) return
  emit('update:modelValue', id); emit('change', id); libraryOpen.value = false
}
function upload(file?: File) {
  if (!file || locked.value) return
  const accepted = props.accept.split(',').some(value => {
    const rule = value.trim().toLowerCase()
    return rule.startsWith('.') ? file.name.toLowerCase().endsWith(rule) : rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule
  })
  if (!accepted) { ElMessage.error(`请选择支持的文件格式：${props.accept}`); return }
  emit('upload', file)
}
function changed(event: Event) {
  const target = event.target as HTMLInputElement
  upload(target.files?.[0]); target.value = ''
}
function drop(event: DragEvent) { dragging.value = false; upload(event.dataTransfer?.files?.[0]) }
</script>

<template>
  <div class="asset-picker" :class="{ 'image-picker': kind === 'image', 'is-dragging': dragging && !locked, 'is-disabled': locked }"
    :aria-busy="uploading" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="drop">
    <div class="asset-preview" :title="selected?.filename">
      <slot v-if="modelValue" name="preview" :id="modelValue">
        <span class="asset-symbol">{{ kind === 'image' ? '▧' : '▤' }}</span>
      </slot>
      <button v-else-if="kind === 'image'" type="button" class="image-empty" :disabled="locked" :aria-label="'上传' + label" @click="input?.click()">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/></svg>
        <span>添加图片</span>
      </button>
      <span v-else class="asset-symbol">▤</span>
    </div>
    <div class="asset-body">
      <div v-if="kind === 'file'" class="asset-name" :title="selected?.filename">{{ selected?.filename || (modelValue ? '已选择素材' : '尚未选择文件') }}</div>
      <div v-if="kind === 'file'" class="asset-hint">{{ uploading ? '正在上传，请稍候…' : selected ? size(selected.bytes) : hint || `支持 ${accept}，可将文件拖到此处` }}</div>
      <div class="asset-actions">
        <el-button :text="kind === 'image'" :disabled="locked" @click="query = ''; libraryOpen = true">{{ kind === 'image' ? '素材库' : '从素材库选择' }}</el-button>
        <el-button type="primary" :text="kind === 'image'" :plain="kind === 'file'" :loading="uploading" :disabled="locked" @click="input?.click()">{{ kind === 'image' ? (modelValue ? '替换' : '上传') : (modelValue ? '上传替换' : '上传文件') }}</el-button>
        <el-button v-if="modelValue" text type="danger" :disabled="locked" @click="choose()">移除</el-button>
      </div>
    </div>
    <input ref="input" class="asset-file-input" hidden type="file" :accept="accept" :disabled="locked" :aria-label="'上传' + label" @change="changed" />
    <el-dialog v-model="libraryOpen" :title="'选择' + label" width="720px" append-to-body class="asset-library-dialog">
      <el-input v-model="query" placeholder="搜索文件名称" clearable :aria-label="'搜索' + label" />
      <div v-if="filtered.length" class="asset-library" :class="{ 'file-library': kind === 'file' }">
        <button v-for="item in filtered" :key="item.id" type="button" class="library-item" :class="{ selected: modelValue === item.id }" :disabled="locked" :aria-pressed="modelValue === item.id" @click="choose(item.id)">
          <div v-if="kind === 'image'" class="library-preview"><slot name="option-preview" :option="item"><span class="asset-symbol">▧</span></slot></div>
          <span class="library-name" :title="item.filename">{{ item.filename }}</span>
          <span class="asset-hint">{{ size(item.bytes) }}{{ modelValue === item.id ? ' · 已选择' : '' }}</span>
        </button>
      </div>
      <el-empty v-else :description="query ? '没有匹配的素材' : '暂无素材，请先上传文件'" />
      <template #footer><el-button @click="libraryOpen = false">取消</el-button></template>
    </el-dialog>
  </div>
</template>

<style scoped>
.asset-picker { display:flex; align-items:center; gap:18px; width:100%; box-sizing:border-box; padding:20px; border:1px solid var(--el-border-color); border-radius:12px; background:var(--el-fill-color-blank); transition:border-color .2s,background .2s; }
.asset-picker.is-dragging { border-color:var(--el-color-primary); background:var(--el-color-primary-light-9); }
.asset-preview { display:grid; place-items:center; width:80px; min-height:96px; flex-shrink:0; border-radius:8px; background:var(--el-fill-color-light); overflow:hidden; }
.asset-symbol { font-size:34px; color:var(--el-text-color-placeholder); }
.asset-body { min-width:0; flex:1; }.asset-name { font-weight:500; color:var(--el-text-color-primary); overflow-wrap:anywhere; line-height:1.5; }
.asset-hint { display:block; color:var(--el-text-color-secondary); font-size:12px; line-height:1.6; margin-top:5px; }
.asset-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }.asset-actions .el-button { margin-left:0; }
.asset-file-input { display:none !important; }
.image-picker { display:inline-flex; flex-direction:column; align-items:flex-start; width:auto; max-width:100%; padding:0; border:0; border-radius:0; background:transparent; gap:8px; }
.image-picker.is-dragging { background:transparent; }
.image-picker .asset-preview { width:120px; height:150px; min-height:0; border-radius:6px; background:var(--el-fill-color-light); outline:1px solid var(--el-border-color-lighter); }
.image-picker.is-dragging .asset-preview { outline:2px solid var(--el-color-primary); }
.image-picker .asset-preview :deep(.design-preview), .image-picker .asset-preview :deep(.el-image), .image-picker .asset-preview :deep(.placeholder) { width:120px; height:150px; border-radius:6px; }
.image-picker .asset-preview :deep(.design-preview) { gap:0; }
.image-picker .asset-body { flex:none; }
.image-picker .asset-actions { margin:0; gap:0; }
.image-picker .asset-actions .el-button { padding:4px 6px; height:28px; font-size:12px; }
.image-picker .asset-actions .el-button:first-child { margin-left:-6px; }
.image-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; width:100%; height:100%; border:0; background:transparent; color:var(--el-text-color-placeholder); font:inherit; font-size:12px; cursor:pointer; }
.image-empty:hover:not(:disabled) { color:var(--el-color-primary); background:var(--el-color-primary-light-9); }
.image-empty:focus-visible { outline:2px solid var(--el-color-primary); outline-offset:-3px; }
.image-empty:disabled { cursor:not-allowed; }
.asset-library { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-top:20px; max-height:440px; overflow:auto; padding:2px; }.file-library { grid-template-columns:1fr; }
.library-item { display:flex; flex-direction:column; gap:5px; padding:12px; border:1px solid var(--el-border-color-light); border-radius:10px; background:var(--el-fill-color-blank); text-align:left; cursor:pointer; font:inherit; min-width:0; }.library-item:hover,.library-item.selected { border-color:var(--el-color-primary); background:var(--el-color-primary-light-9); }.library-item:focus-visible { outline:2px solid var(--el-color-primary); outline-offset:1px; }
.library-preview { display:grid; place-items:center; height:110px; width:100%; pointer-events:none; }.library-name { width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px; color:var(--el-text-color-primary); }
@media(max-width:600px) { .asset-picker:not(.image-picker) { padding:14px; gap:12px; }.asset-picker:not(.image-picker) .asset-preview { width:60px; }.asset-library { grid-template-columns:repeat(2,minmax(0,1fr)); }.file-library { grid-template-columns:1fr; } }
</style>
<style>
.asset-library-dialog { max-width:calc(100vw - 32px); }
</style>
