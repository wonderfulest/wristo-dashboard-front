<template>
  <el-select v-model="appId" filterable clearable style="width:100%" :loading="loading"
    placeholder="按名称或 App ID 搜索池内作品" no-data-text="当天资源池暂无可推送作品"
    @change="preview">
    <el-option v-for="item in items" :key="item.appId" :value="item.appId"
      :label="item.name + ' (#' + item.appId + ')'" />
  </el-select>
  <span v-if="error" role="alert">{{ error }}</span>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { getPushPool, type PushPoolChoice } from '@/api/watchface-push'
import { getProduct } from '@/api/products'
import type { Product } from '@/types/product'

const props = defineProps<{ day: string; channel: 'ios' | 'wechat' }>()
const appId = defineModel<number>()
const emit = defineEmits<{ selected: [product: Product] }>()
const items = ref<PushPoolChoice[]>([])
const loading = ref(false)
const error = ref('')

watch(() => props.day, async (day, _, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  loading.value = true
  items.value = []
  error.value = ''
  try {
    const result = await getPushPool(day, props.channel)
    if (!current) return
    if (result.code !== 0 || !result.data) throw new Error()
    items.value = result.data
    if (appId.value && !items.value.some(item => item.appId === appId.value)) {
      appId.value = undefined
      error.value = '原作品已不可推送，请重新选择'
    }
  } catch {
    if (current) error.value = '资源池加载失败，请重新打开排期'
  } finally {
    if (current) loading.value = false
  }
}, { immediate: true })

async function preview(id?: number) {
  error.value = ''
  if (!id || props.channel !== 'ios') return
  try {
    const result = await getProduct(id)
    if (appId.value === id && result.code === 0 && result.data) emit('selected', result.data)
  } catch {
    if (appId.value === id) error.value = '作品预览加载失败'
  }
}
</script>
