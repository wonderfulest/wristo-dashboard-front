<template>
  <div class="user-login-time">
    <span>{{ formatUserManagementTime(value) }}</span>
    <el-tag size="small" effect="plain" :class="`recency-${recency.tone}`" title="按距今 1、3、7、30、90 天划分；具体时间为北京时间">
      {{ recency.label }}
    </el-tag>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { formatUserManagementTime, userLoginRecency } from '@/utils/userManagementTime'

const props = defineProps<{ value?: string | null }>()
const now = ref(Date.now())
const recency = computed(() => userLoginRecency(props.value, now.value))
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 60_000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<style scoped>
.user-login-time { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 2px 0; }
.el-tag { --el-tag-text-color: var(--recency-color); --el-tag-border-color: var(--recency-color); --el-tag-bg-color: var(--el-bg-color); }
.recency-day { --recency-color: #15803d; }
.recency-three-days { --recency-color: #0e7490; }
.recency-week { --recency-color: #2563eb; }
.recency-month { --recency-color: #7c3aed; }
.recency-three-months { --recency-color: #b45309; }
.recency-older { --recency-color: #b91c1c; }
.recency-unknown { --recency-color: #6b7280; }
</style>
