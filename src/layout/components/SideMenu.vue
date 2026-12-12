<template>
  <nav aria-label="主导航">
    <el-menu
      popper-class="workspace-flyout"
      :default-active="active"
      :collapse="collapsed"
      :collapse-transition="false"
      unique-opened
    >
      <el-sub-menu v-for="list in lists" :key="list.title" :index="list.title">
        <template #title
          ><el-icon><component :is="list.icon" /></el-icon><span>{{ list.title }}</span></template
        >
        <el-menu-item v-if="!list.paths.length" disabled index="empty">点击页面旁的星标收藏</el-menu-item>
        <el-menu-item v-for="path in list.paths" :key="path" :index="list.title + path">
          <router-link
            class="destination"
            :to="path"
            :title="lookup.get(path)?.context"
            @click="emit('navigate')"
            >{{ lookup.get(path)?.title }}</router-link
          >
        </el-menu-item>
      </el-sub-menu>
      <template v-for="group in topMenus" :key="group.key">
        <div v-if="sections.has(group.key)" class="section">{{ collapsed ? '' : sections.get(group.key) }}</div>
        <el-menu-item v-if="group.key === 'home'" index="/dashboard" @click="openHome">
          <el-icon><House /></el-icon><template #title>工作台</template>
        </el-menu-item>
        <el-menu-item v-else-if="group.key==='tasks'" index="/dashboard/tasks" @click="openTasks">
          <el-icon><List/></el-icon><template #title>任务中心</template>
        </el-menu-item>
        <el-sub-menu v-else :index="group.key">
          <template #title
            ><el-icon><component :is="icons[group.icon || '']" /></el-icon><span>{{ group.title }}</span></template
          >
          <template v-for="item in group.children" :key="item.key">
            <el-menu-item-group v-if="item.children" :title="item.title">
              <el-menu-item v-for="page in item.children" :key="page.key" :index="page.path!">
                <MenuLink :page="page" @navigate="emit('navigate')" />
              </el-menu-item>
            </el-menu-item-group>
            <el-menu-item v-else :index="item.path!"
              ><MenuLink :page="item" @navigate="emit('navigate')"
            /></el-menu-item>
          </template>
        </el-sub-menu>
      </template>
    </el-menu>
  </nav>
</template>
<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import {
  List,
  House,
  TrendCharts,
  Watch,
  EditPen,
  User,
  ShoppingCart,
  Shop,
  Promotion,
  Connection,
  Coin,
  Headset,
  Trophy,
  Tools,
  Setting,
  Monitor,
  Star,
  Clock,
} from '@element-plus/icons-vue'
import { menuPages, topMenus, navigationSections } from '@/config/menu'
import { useNavigation } from '@/store/navigation'
import MenuLink from './MenuLink.vue'
defineProps<{ collapsed?: boolean }>()
const emit = defineEmits(['navigate'])
const route = useRoute(),
  router = useRouter(),
  nav = useNavigation()
const active = computed(() => String(route.meta.breadcrumbParent || route.path))
const icons: Record<string, Component> = {
  List,
  House,
  TrendCharts,
  Watch,
  EditPen,
  User,
  ShoppingCart,
  Shop,
  Promotion,
  Connection,
  Coin,
  Headset,
  Trophy,
  Tools,
  Setting,
  Monitor,
}
const sections = new Map(navigationSections.map((s) => [s.start, s.title]))
const lookup = new Map(menuPages.map((p) => [p.path, p]))
const lists = computed(() => [
  { title: '我的收藏', icon: Star, paths: nav.favorites },
  { title: '最近访问', icon: Clock, paths: nav.recent },
])
function openTasks(){
  router.push('/dashboard/tasks')
  emit('navigate')
}
function openHome() {
  router.push('/dashboard')
  emit('navigate')
}
</script>
<style scoped>
.el-menu {
  border: 0;
  --el-menu-item-height: 39px;
  --el-menu-sub-item-height: 34px;
  --el-menu-hover-bg-color: #f2f6f4;
  --el-menu-text-color: #35443f;
  --el-menu-active-color: var(--accent);
  --el-menu-base-level-padding: 14px;
}
.section {
  margin: 16px 15px 5px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  font-weight: 600;
  color: #75857e;
  letter-spacing: 0.08em;
}
.el-menu:not(.el-menu--collapse) .section::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--line);
}
.el-menu--collapse .section {
  border-top: 1px solid var(--line);
  margin: 8px 15px;
}
:deep(.el-sub-menu__title),
:deep(.el-menu-item) {
  border-radius: 8px;
}
:deep(.el-menu-item.is-active) {
  background: #e3f6ed;
  font-weight: 600;
}
:deep(.is-active > .el-sub-menu__title) {
  color: var(--accent);
  font-weight: 600;
}
.el-menu:not(.el-menu--collapse) :deep(.el-sub-menu.is-opened > .el-sub-menu__title) {
  background: #f2f6f4;
  font-weight: 600;
}
.el-menu:not(.el-menu--collapse) :deep(.el-menu--inline) {
  margin: 3px 0 6px 37px;
  border-left: 1px solid #dce6e1;
}
:deep(.el-menu-item-group__title) {
  padding: 10px 7px 4px 16px !important;
  font-size: 12px;
  font-weight: 600;
  color: #61766d;
}
:deep(.el-sub-menu .el-menu-item) {
  min-width: 0;
  padding: 0 7px 0 16px !important;
}
:deep(.el-menu-item-group > ul) {
  margin: 0 0 5px 15px;
  border-left: 1px solid #dce6e1;
}
.destination {
  font-size: 13px;
  color: inherit;
  width: 100%;
}
:global(.workspace-flyout .el-menu--popup) {
  max-height: 80vh;
  overflow-y: auto;
}
</style>
