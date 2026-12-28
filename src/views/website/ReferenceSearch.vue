<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { Camera, UploadFilled } from '@element-plus/icons-vue'
import { encodeVisual, type VisualReference } from '@/api/visual-search'

const emit = defineEmits<{ search: [value: VisualReference] }>()
const open = ref(false), ready = ref(false), busy = ref(false)
const file = ref<HTMLInputElement>(), canvas = ref<HTMLCanvasElement>()
const zoom = ref(1), error = ref('')
let image: HTMLImageElement | undefined
let revision = 0, x = 0, y = 0
let drag: { id: number; x: number; y: number } | undefined
let request: AbortController | undefined

function release() {
  revision++
  request?.abort()
  image = drag = undefined
  busy.value = ready.value = false
  zoom.value = 1
  error.value = ''
  if (file.value) file.value.value = ''
  canvas.value?.getContext('2d')?.clearRect(0, 0, 640, 640)
}
onBeforeUnmount(release)

function side() {
  return image ? Math.min(image.naturalWidth, image.naturalHeight) / zoom.value : 0
}
function draw() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !image || busy.value) return
  const size = side(), half = size / 2
  x = Math.max(half, Math.min(x, image.naturalWidth - half))
  y = Math.max(half, Math.min(y, image.naturalHeight - half))
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 640, 640)
  ctx.save()
  ctx.beginPath()
  ctx.arc(320, 320, 320, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(image, x - half, y - half, size, size, 0, 0, 640, 640)
  ctx.restore()
}
function center() {
  if (!image) return
  zoom.value = 1
  x = image.naturalWidth / 2
  y = image.naturalHeight / 2
  draw()
}
async function choose(source?: File) {
  if (!source || busy.value) return
  release()
  const version = revision
  if (!['image/jpeg', 'image/png'].includes(source.type) || source.size > 4 * 1024 * 1024) {
    error.value = '请选择 4 MB 以内的 PNG 或 JPEG 图片。'
    return
  }
  const url = URL.createObjectURL(source)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (version !== revision) return
    if (Math.min(img.naturalWidth, img.naturalHeight) < 64 || Math.max(img.naturalWidth, img.naturalHeight) > 4096)
      throw Error()
    image = img
    ready.value = true
    await nextTick()
    if (version === revision) center()
  } catch {
    if (version === revision) error.value = '无法读取图片，请检查文件格式和尺寸（64–4096 像素）。'
  } finally {
    URL.revokeObjectURL(url)
  }
}
function start(event: PointerEvent) {
  if (!event.isPrimary || busy.value) return
  canvas.value?.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
}
function move(event: PointerEvent) {
  if (busy.value || !drag || event.pointerId !== drag.id || !canvas.value) return
  const scale = side() / canvas.value.clientWidth
  x -= (event.clientX - drag.x) * scale
  y -= (event.clientY - drag.y) * scale
  drag.x = event.clientX
  drag.y = event.clientY
  draw()
}
function nudge(event: KeyboardEvent) {
  if (busy.value) return
  const step = side() / 30
  switch (event.key) {
    case 'ArrowLeft': x += step; break
    case 'ArrowRight': x -= step; break
    case 'ArrowUp': y += step; break
    case 'ArrowDown': y -= step; break
    default: return
  }
  event.preventDefault()
  draw()
}
async function search() {
  const crop = canvas.value
  if (!ready.value || busy.value || !crop) return
  const current = request = new AbortController()
  busy.value = true
  error.value = ''
  try {
    const jpeg = await new Promise<Blob | null>(resolve => crop.toBlob(resolve, 'image/jpeg', .95))
    if (!jpeg) throw Error()
    if (current.signal.aborted) return
    const probe = await encodeVisual(jpeg, current.signal)
    if (current.signal.aborted) return
    const thumb = document.createElement('canvas')
    thumb.width = thumb.height = 80
    thumb.getContext('2d')?.drawImage(crop, 0, 0, 80, 80)
    emit('search', { probe, preview: thumb.toDataURL('image/jpeg', .85) })
    open.value = false
  } catch {
    if (!current.signal.aborted) error.value = '暂时无法搜索，请检查表盘是否清晰或稍后再试。'
  } finally {
    if (!current.signal.aborted) busy.value = false
  }
}
</script>

<template>
  <el-button type="primary" plain :icon="Camera" @click="open = true">以图搜索</el-button>
  <el-dialog v-model="open" title="以图搜索" append-to-body destroy-on-close width="min(440px, 94vw)"
    align-center @close="release">
    <div class="visual-upload" @dragover.prevent @drop.prevent="choose($event.dataTransfer?.files[0])">
      <input ref="file" hidden type="file" accept="image/png,image/jpeg" @change="choose(file?.files?.[0])" />
      <button v-if="!ready" type="button" class="drop" @click="file?.click()">
        <el-icon size="30"><UploadFilled /></el-icon>
        选择或拖入表盘图片
        <small>PNG / JPEG · 4 MB 以内</small>
      </button>
      <template v-else>
        <canvas ref="canvas" width="640" height="640" tabindex="0" aria-label="拖动或使用方向键对齐表盘"
          @pointerdown="start" @pointermove="move" @lostpointercapture="drag = undefined" @keydown="nudge" />
        <div class="crop-controls">
          <input v-model.number="zoom" type="range" :disabled="busy" min="1" max="6" step=".05"
            aria-label="缩放" @input="draw" />
          <el-button link :disabled="busy" @click="center">居中</el-button>
          <el-button link type="primary" :disabled="busy" @click="file?.click()">换图</el-button>
        </div>
      </template>
      <p>建议拍摄亮屏表盘，避开反光并对齐圆框。点击搜索后仅发送圆框内的图像，搜索服务不保存图片。</p>
      <p v-if="error" role="alert">{{ error }}</p>
    </div>
    <template #footer>
      <el-button @click="open = false">取消</el-button>
      <el-button type="primary" :disabled="!ready" :loading="busy" @click="search">搜索相似表盘</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.visual-upload { display: grid; gap: 12px; line-height: 1.5; }
.drop { display: grid; justify-items: center; align-content: center; gap: 8px; min-height: 196px; cursor: pointer;
  border: 1px dashed var(--el-border-color-darker); border-radius: 10px; background: var(--el-fill-color-light);
  color: var(--el-text-color-primary); font: inherit; }
.drop:hover, .drop:focus-visible { border-color: var(--el-color-primary); color: var(--el-color-primary); }
canvas { width: min(280px, 72vw, 38vh); height: auto; justify-self: center; border-radius: 50%; cursor: grab; touch-action: none;
  box-shadow: 0 0 0 1px var(--el-border-color); }
canvas:active { cursor: grabbing; }
.crop-controls { display: flex; gap: 10px; align-items: center; }
.crop-controls input { min-width: 0; flex: 1; accent-color: var(--el-color-primary); }
p, small { color: var(--el-text-color-regular); font-size: 13px; margin: 0; }
p[role="alert"] { color: var(--el-color-danger); }
</style>
