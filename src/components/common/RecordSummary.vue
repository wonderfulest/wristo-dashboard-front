<template>
  <div class="record">
    <header>
      <el-avatar v-if="image" :size="72" :src="image">{{ title.slice(0, 1) }}</el-avatar>
      <div>
        <h2>{{ title }}</h2>
        <el-button link type="primary" @click="copy">{{ identity }} · 复制</el-button>
      </div>
    </header>
    <div class="facts">
      <div v-for="(value, label) in metrics" :key="label">
        <small>{{ label }}</small
        ><strong>{{ value ?? '—' }}</strong>
      </div>
    </div>
    <nav><slot name="actions" /></nav>
    <slot />
  </div>
</template>
<script setup lang="ts">
import { ElMessage } from 'element-plus'
const props = defineProps<{
  title: string
  identity: string
  image?: string | null
  metrics: Record<string, number | string | null | undefined>
}>()
async function copy() {
  try {
    await navigator.clipboard.writeText(props.identity)
    ElMessage.success('已复制')
  } catch {
    ElMessage.warning('复制失败，请手动复制')
  }
}
</script>
<style scoped>
header,
nav {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
h2 {
  margin: 0 0 5px;
  overflow-wrap: anywhere;
}
.facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(105px, 1fr));
  gap: 10px;
  margin-bottom: 20px;
}
.facts div {
  padding: 14px;
  background: var(--canvas);
  border-radius: 10px;
}
small {
  color: #576961;
}
strong {
  display: block;
  margin-top: 6px;
  font-size: 18px;
}
nav :deep(a) {
  font-size: 14px;
  color: var(--accent);
  border-bottom: 1px solid currentColor;
}
.record :deep(.el-descriptions__content) {
  overflow-wrap: anywhere;
}
</style>
