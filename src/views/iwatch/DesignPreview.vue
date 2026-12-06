<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { getAssetPreview, type Design } from '@/api/iwatch'

const props = defineProps<{ design: Design; large?: boolean }>()
const source = computed(() => {
  const d = props.design
  if (d.cms?.previewAssetID) return { assetID: d.cms.previewAssetID, label: '效果图' }
  if (d.cms?.imageAssetID) return { assetID: d.cms.imageAssetID, label: '背景图' }
  const preview = d.package?.previewURL || d.previewURL
  if (typeof preview === 'string' && /^https?:\/\//.test(preview)) return { url: preview, label: '效果图' }
  if (d.imageURL && /^https?:\/\//.test(d.imageURL)) return { url: d.imageURL, label: '背景图' }
  return undefined
})
const url = ref(''), loading = ref(false), failed = ref(false)
let controller: AbortController | undefined
let objectURL = ''
function cleanup() {
  controller?.abort()
  if (objectURL) URL.revokeObjectURL(objectURL)
  objectURL = ''
}
watch(source, async value => {
  cleanup()
  url.value = ''; failed.value = false; loading.value = false
  if (!value) return
  if (!value.assetID) { url.value = value.url || ''; return }
  const request = new AbortController()
  controller = request; loading.value = true
  try {
    const blob = await getAssetPreview(value.assetID, request.signal)
    if (request.signal.aborted) return
    objectURL = URL.createObjectURL(blob)
    url.value = objectURL
  } catch {
    if (!request.signal.aborted) failed.value = true
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}, { immediate: true })
onBeforeUnmount(cleanup)
</script>

<template>
  <div class="design-preview" :class="{ large }">
    <el-image v-if="url && !failed" :key="url" :src="url" :alt="design.name + ' ' + source?.label"
      fit="contain" :preview-src-list="[url]" preview-teleported @error="failed = true" />
    <div v-else class="placeholder" role="status">{{ loading ? '加载中…' : failed ? '图片加载失败' : '暂无效果图' }}</div>
    <span v-if="source && !loading && !failed">{{ source.label }} · 点击放大</span>
  </div>
</template>

<style scoped>
.design-preview { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 120px; }
.el-image, .placeholder { width: 120px; height: 144px; border-radius: 8px; background: #f1f5f9; }
.placeholder { display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 13px; }
span { color: #64748b; font-size: 12px; }
.large { width: 100%; margin-bottom: 20px; }
.large .el-image, .large .placeholder { width: 240px; height: 288px; max-width: 100%; }
</style>
