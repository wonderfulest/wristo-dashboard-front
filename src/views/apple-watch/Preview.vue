<script setup lang="ts">
import { ref, watch } from 'vue'
import { appleWatch } from '@/api/appleWatch'
import type { Offer, Picture } from '@/types/appleWatch'

const props = defineProps<{ offer: Offer; picture?: Picture }>()
const src = ref('')
const failed = ref(false)
watch([() => props.offer, () => props.picture], ([offer, picture], _, cleanup) => {
  const controller = new AbortController()
  failed.value = false
  src.value = ''
  cleanup(() => {
    controller.abort()
    if (src.value) URL.revokeObjectURL(src.value)
  })
  appleWatch.asset(offer, picture ?? 'preview', controller.signal).then(async blob => {
    if (crypto.subtle) {
      const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
      const expected = picture?.sha256 ?? offer.previewSha
      if (Array.from(new Uint8Array(hash), v => v.toString(16).padStart(2,'0')).join('') !== expected)
        throw new Error('预览校验失败')
    }
    if (!controller.signal.aborted) src.value = URL.createObjectURL(blob)
  }).catch(() => { if (!controller.signal.aborted) failed.value = true })
}, { immediate: true })
</script>

<template>
  <img v-if="src" :src="src" :alt="offer.translations.en.name" />
  <span v-else>{{ failed ? '无预览' : '…' }}</span>
</template>

<style scoped>
img, span { display: inline-block; width: 52px; height: 62px; object-fit: contain; vertical-align: middle; }
</style>
