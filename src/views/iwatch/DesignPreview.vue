<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { loadPreviewImage } from './imageLoader'
import { getAssetPreview, getAssetThumbnail, type Design } from '@/api/iwatch'
const props = defineProps<{ design: Design; large?: boolean; compact?: boolean; passive?: boolean; assetID?: string }>()
const source = computed(() => {
  if (props.assetID) return { assetID: props.assetID, label: '素材图' }
  const d = props.design
  if (d.cms?.previewAssetID) return { assetID: d.cms.previewAssetID, label: '效果图' }
  if (d.cms?.imageAssetID) return { assetID: d.cms.imageAssetID, label: '背景图' }
  const preview = d.package?.previewURL || d.previewURL
  if (typeof preview === 'string' && /^https?:\/\//.test(preview)) return { url: preview, label: '效果图' }
  if (d.imageURL && /^https?:\/\//.test(d.imageURL)) return { url: d.imageURL, label: '背景图' }
  return undefined
})
const root = ref<HTMLElement>(), visible = ref(false), url = ref(''), loading = ref(false), failed = ref(false)
const fullURL = ref(''), fullLoading = ref(false), fullError = ref(false), showFull = ref(false)
let observer: IntersectionObserver | undefined, generation = 0
let controller: AbortController | undefined
function closeFull() { showFull.value = false; controller?.abort(); fullLoading.value = false; if (fullURL.value.startsWith('blob:')) URL.revokeObjectURL(fullURL.value); fullURL.value = '' }
function cleanup() { generation++; closeFull(); if (url.value.startsWith('blob:')) URL.revokeObjectURL(url.value); url.value = '' }
// Watch identity rather than the source object: status/name edits must not refetch images.
watch([() => source.value?.assetID || source.value?.url, visible], async () => {
  cleanup(); failed.value = false; fullError.value = false; loading.value = false
  const value = source.value, version = generation
  if (!value || !visible.value) return
  loading.value = true
  let preparedURL = '', expired = false
  try {
    const readyURL = await loadPreviewImage(async () => {
      preparedURL = value.assetID ? URL.createObjectURL(await getAssetThumbnail(value.assetID)) : value.url || ''
      const image = new Image()
      image.src = preparedURL
      try { await image.decode() }
      catch (error) { if (preparedURL.startsWith('blob:')) URL.revokeObjectURL(preparedURL); preparedURL = ''; throw error }
      if (expired || version !== generation) { if (preparedURL.startsWith('blob:')) URL.revokeObjectURL(preparedURL); preparedURL = ''; throw new Error('预览已变更') }
      return preparedURL
    })
    if (version === generation) url.value = readyURL
    else if (readyURL.startsWith('blob:')) URL.revokeObjectURL(readyURL)
  } catch { expired = true; if (preparedURL.startsWith('blob:')) URL.revokeObjectURL(preparedURL); if (version === generation) failed.value = true }
  finally { if (version === generation) loading.value = false }
}, { immediate: true })
async function openFull() {
  if (fullLoading.value) return
  const value = source.value, version = generation
  if (!value) return
  fullLoading.value = true; fullError.value = false
  const request = new AbortController(); controller = request
  try {
    const blob = value.assetID ? await getAssetPreview(value.assetID, request.signal) : undefined
    if (version !== generation || request.signal.aborted) return
    fullURL.value = blob ? URL.createObjectURL(blob) : value.url || ''
    showFull.value = true
  } catch { if (version === generation && !request.signal.aborted) fullError.value = true }
  finally { if (version === generation) fullLoading.value = false }
}
onMounted(() => {
  if (!('IntersectionObserver' in window)) { visible.value = true; return }
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { visible.value = true; observer?.disconnect() }
  }, { rootMargin: '0px' })
  if (root.value) observer.observe(root.value)
})
onBeforeUnmount(() => { observer?.disconnect(); cleanup() })
</script>
<template>
  <div ref="root" class="design-preview" :class="{ large, compact }">
    <el-image v-if="passive && url && !failed" :src="url" :alt="source?.label" fit="contain" @error="failed = true" />
    <button v-else-if="url && !failed" class="preview-button" :aria-label="'放大 ' + design.name" @click="openFull">
      <el-image :src="url" :alt="design.name + ' ' + source?.label" fit="contain" @error="failed = true" />
    </button>
    <div v-else class="placeholder" role="status">{{ loading ? '加载中…' : failed ? '图片加载失败' : source ? '等待加载' : '暂无效果图' }}</div>
    <span v-if="source && !failed">{{ fullLoading ? '高清图加载中…' : fullError ? '高清图加载失败，点击重试' : source.label + ' · 点击放大' }}</span>
    <el-image-viewer v-if="showFull" :url-list="[fullURL]" teleported @close="closeFull" />
  </div>
</template>
<style scoped>
.preview-button { padding: 0; border: 0; background: transparent; cursor: zoom-in; }
.design-preview { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 120px; }
.el-image, .placeholder { width: 120px; height: 150px; border-radius: 8px; background: #f1f5f9; }
.placeholder { display: flex; align-items: center; justify-content: center; color: #64748b; font-size: 13px; }
span { color: #64748b; font-size: 12px; }
.large { width: 100%; margin-bottom: 20px; }
.large .el-image, .large .placeholder { width: 240px; height: 300px; max-width: 100%; }
.compact { width:64px; flex-shrink:0; }.compact .el-image,.compact .placeholder { width:64px; height:80px; }.compact > span { display:none; }
</style>
