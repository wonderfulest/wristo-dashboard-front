<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { cropRect, IMAGE_WIDTH, IMAGE_HEIGHT } from './imageSizing'
const props = defineProps<{ image: HTMLImageElement; filename: string }>()
const emit = defineEmits<{ cancel: []; confirm: [file: File] }>()
const canvas = ref<HTMLCanvasElement>(), zoom = ref(1), x = ref(50), y = ref(50), busy = ref(false), error = ref('')
function paint(target: HTMLCanvasElement) {
  const ctx = target.getContext('2d')!
  const rect = cropRect(props.image.naturalWidth, props.image.naturalHeight, zoom.value, x.value, y.value)
  ctx.clearRect(0, 0, target.width, target.height)
  ctx.drawImage(props.image, rect.x, rect.y, rect.width, rect.height, 0, 0, target.width, target.height)
}
watch([zoom, x, y, canvas], async () => { await nextTick(); if (canvas.value) paint(canvas.value) })
async function confirm() {
  busy.value = true; error.value = ''
  try {
    const output = document.createElement('canvas'); output.width = IMAGE_WIDTH; output.height = IMAGE_HEIGHT; paint(output)
    const blob = await new Promise<Blob>((resolve, reject) => output.toBlob(value => value ? resolve(value) : reject(new Error('图片导出失败')), 'image/png'))
    emit('confirm', new File([blob], props.filename.replace(/\.[^.]+$/, '') + '-1200x1500.png', { type: 'image/png' }))
  } catch (e) { error.value = String(e) } finally { busy.value = false }
}
</script>
<template>
  <el-dialog :model-value="true" title="裁剪图片 · 4:5" width="min(560px, 94vw)" top="4vh" append-to-body :close-on-click-modal="false" :before-close="() => !busy && emit('cancel')">
    <p>原图 {{ image.naturalWidth }}×{{ image.naturalHeight }} · 输出 1200×1500 px。调整缩放和位置，原文件保留。</p>
    <canvas ref="canvas" width="240" height="300" aria-label="裁剪效果预览" />
    <el-alert v-if="image.naturalWidth < 1200 || image.naturalHeight < 1500" title="原图分辨率较低，放大后可能不够清晰" type="warning" :closable="false" />
    <label>缩放<el-slider v-model="zoom" aria-label="缩放" :min="1" :max="4" :step="0.01" :disabled="busy" /></label>
    <label>水平位置<el-slider v-model="x" aria-label="水平位置" :disabled="busy" /></label>
    <label>垂直位置<el-slider v-model="y" aria-label="垂直位置" :disabled="busy" /></label>
    <el-alert v-if="error" :title="error" type="error" />
    <template #footer><el-button :disabled="busy" @click="emit('cancel')">取消</el-button><el-button type="primary" :loading="busy" @click="confirm">确认裁剪并上传</el-button></template>
  </el-dialog>
</template>
<style scoped>
canvas { display:block; margin:16px auto; height:min(300px, 32vh); width:auto; max-width:100%; background:#f1f5f9; }p,label { font-size:13px; color:#64748b; }label { display:block; margin-top:12px; }
</style>
