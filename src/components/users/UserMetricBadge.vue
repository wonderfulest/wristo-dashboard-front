<template>
  <el-tag class="user-metric-badge" :type="positive ? 'success' : 'info'" size="small" effect="light" :disable-transitions="true">
    {{ label }}
  </el-tag>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  value?: number | null
  kind?: 'count' | 'bundle'
  emptyText?: string
}>(), { kind: 'count', emptyText: '暂无' })

const positive = computed(() => props.kind === 'bundle' ? props.value === 1 : typeof props.value === 'number' && props.value > 0)
const label = computed(() => {
  if (props.kind === 'bundle') {
    return props.value === 1 ? '持有套餐' : props.value === 0 ? '未持有套餐' : props.emptyText
  }
  return typeof props.value === 'number' && Number.isFinite(props.value)
    ? props.value.toLocaleString('zh-CN')
    : props.emptyText
})
</script>

<style scoped>
.user-metric-badge {
  min-width: 64px;
  height: 24px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  vertical-align: middle;
}
</style>
