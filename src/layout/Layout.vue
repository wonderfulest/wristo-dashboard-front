<template>
  <div class="global-layout">
    <aside v-if="!isTablet" :class="{ compact: nav.collapsed }">
      <router-link class="brand" to="/dashboard" aria-label="Wristo 工作台"
        ><img
          v-if="!logoFailed"
          :src="
            nav.collapsed
              ? 'https://cdn.wristo.io/brands/wristo-logo/svg/wristo-mark.svg'
              : 'https://cdn.wristo.io/brands/wristo-logo/svg/wristo-logo-horizontal.svg'
          "
          height="28"
          alt="Wristo"
          @error="logoFailed = true"
        />
        <svg v-else width="28" height="28" viewBox="0 0 28 28">
          <rect width="28" height="28" rx="8" fill="#098455" />
          <path
            d="M5 9l5 11 4-9 4 9 5-11"
            stroke="white"
            stroke-width="2.8"
            fill="none"
            stroke-linejoin="round"
          /></svg
        ><span v-if="logoFailed && !nav.collapsed">Wristo</span></router-link
      >
      <SideMenu :collapsed="nav.collapsed" />
    </aside>
    <div class="workspace">
      <HeaderBar :mobile="isTablet" @toggle="toggle" />
      <main
        class="page-content"
        :class="{ 'credits-workspace': route.meta.creditsWorkspace }"
        data-mobile-table-fallback
      >
        <router-view />
      </main>
      <AppFooter />
    </div>
    <el-drawer v-model="open" title="Wristo" direction="ltr" size="min(86vw,320px)" class="mobile-menu-drawer">
      <SideMenu @navigate="open = false" />
    </el-drawer>
  </div>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useResponsive } from '@/composables/useResponsive'
import { useNavigation } from '@/store/navigation'
import HeaderBar from './components/HeaderBar.vue'
import SideMenu from './components/SideMenu.vue'
import AppFooter from './components/AppFooter.vue'
const logoFailed = ref(false)
const nav = useNavigation(),
  route = useRoute(),
  open = ref(false)
const { isTablet } = useResponsive()
function toggle() {
  if (isTablet.value) open.value = true
  else nav.collapsed = !nav.collapsed
}
watch(isTablet, () => (open.value = false))
watch(
  () => route.path,
  (path) => {
    open.value = false
    nav.visit(path)
  },
  { immediate: true },
)
</script>
<style scoped>
.global-layout {
  display: flex;
  min-height: 100vh;
  background: var(--canvas);
}
aside {
  position: sticky;
  top: 0;
  height: 100dvh;
  overflow-y: auto;
  scrollbar-width: thin;
  background: white;
  border-right: 1px solid var(--line);
  flex: 0 0 232px;
  padding: 0 9px 24px;
}
aside.compact {
  padding: 0;
  flex-basis: 65px;
}
.brand {
  height: 56px;
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 23px;
  letter-spacing: -1px;
  font-weight: 750;
  padding-left: 15px;
  margin-bottom: 8px;
  position: sticky;
  top: 0;
  background: white;
  z-index: 2;
}
.compact .brand {
  padding-left: 18px;
}
.workspace {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}
.page-content {
  min-width: 0;
  flex: 1;
  padding: 22px;
  overflow-x: auto;
}
@media (max-width: 768px) {
  .page-content {
    padding: 12px;
  }
}
</style>
