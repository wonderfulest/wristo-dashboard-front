<template>
  <div class="dashboard">
    <div class="intro">
      <DashboardFilterBar />
      <el-button @click="toolsOpen = true">管理工具</el-button>
    </div>
    <nav aria-label="常用功能" class="shortcuts">
      <router-link v-for="page in shortcuts" :key="page.path" :to="page.path">{{ page.title }} ↗</router-link>
    </nav>
    <OperationsInbox />
    <ReviewCenter />
    <BusinessOverview />
    <DesignOutputOverview />
    <el-drawer v-model="toolsOpen" title="管理工具" size="min(1080px,95vw)">
      <ReviewTimeControl />
      <AppManagement />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import ReviewCenter from '@/components/dashboard/ReviewCenter.vue'
import AppManagement from '@/components/dashboard/AppManagement.vue'
import ReviewTimeControl from '@/components/dashboard/ReviewTimeControl.vue'
import DashboardFilterBar from '@/components/dashboard/DashboardFilterBar.vue'
import BusinessOverview from '@/components/dashboard/BusinessOverview.vue'
import DesignOutputOverview from '@/components/dashboard/DesignOutputOverview.vue'
import OperationsInbox from '@/components/dashboard/OperationsInbox.vue'
import { ref, computed } from 'vue'
import { useNavigation } from '@/store/navigation'
import { menuPages } from '@/config/menu'
const toolsOpen = ref(false)
const nav = useNavigation()
const shortcuts = computed(() => {
  const defaults = [
    'user-management',
    'history',
    'products',
    'design-review',
    'promotion-campaigns',
    'packaging-queue',
    'watchface-rules',
    'points-ledger',
  ]
  const paths = [...nav.favorites, ...defaults.map((key) => menuPages.find((page) => page.key === key)?.path)]
  return [...new Set(paths)].flatMap((path) => menuPages.filter((page) => page.path === path)).slice(0, 8)
})
</script>

<style scoped>
.dashboard {
  max-width: 1480px;
  margin: auto;
}
.intro,
.shortcuts {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.intro :deep(.control-bar) {
  padding: 0;
  border: 0;
  box-shadow: none;
  background: none;
}
.shortcuts {
  justify-content: flex-start;
  gap: 8px;
  flex-wrap: wrap;
}
.shortcuts a {
  font-size: 13px;
  padding: 8px 12px;
  background: white;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.shortcuts a:hover {
  border-color: var(--accent);
  color: var(--accent);
}
.dashboard :deep(.review-center) {
  margin-top: 18px;
  background: white;
  padding: 16px;
}
.dashboard :deep(.review-grid) {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.dashboard :deep(.review-card) {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 4px;
  padding: 10px 12px;
}
.dashboard :deep(.review-card strong) {
  grid-row: span 2;
  font-size: 20px;
}
.dashboard :deep(.review-action) {
  display: none;
}
.dashboard :deep(.review-note) {
  color: #65756c;
}
@media (max-width: 640px) {
  .shortcuts {
    flex-wrap: nowrap;
    overflow: auto;
    white-space: nowrap;
  }
  .intro :deep(p) {
    display: none;
  }
}
@media (max-width: 1220px) {
  .dashboard :deep(.review-grid) {
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  }
}
</style>
