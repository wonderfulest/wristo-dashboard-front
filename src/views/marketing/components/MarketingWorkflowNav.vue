<template>
  <nav class="marketing-workflow" aria-label="邮件营销流程">
    <router-link v-for="step in steps" :key="step.path" :to="step.path" :class="{ active: $route.path.startsWith(step.path) }">{{ step.title }}</router-link>
  </nav>
</template>
<script setup lang="ts">
const steps = [
  { title: '邮件工作区', path: '/marketing/campaigns' },
  { title: '分群资源', path: '/marketing/segments' },
  { title: '邮件模板', path: '/marketing/email-templates' },
  { title: '用户画像', path: '/marketing/user-profiles' },
]
</script>
<style scoped>
.marketing-workflow { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
a { color: var(--el-text-color-regular); padding: 6px 10px; border-radius: 4px; text-decoration: none; background: var(--el-fill-color-light); }
a.active { color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
</style>
