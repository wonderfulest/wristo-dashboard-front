<template>
  <header>
    <button :aria-label="mobile ? '打开菜单' : nav.collapsed ? '展开菜单' : '收起菜单'" @click="emit('toggle')">
      <el-icon><Expand v-if="mobile || nav.collapsed" /><Fold v-else /></el-icon>
    </button>
    <Breadcrumb v-if="!mobile && route.path !== '/dashboard'" /><strong v-else>{{
      mobile ? 'Wristo' : '工作台'
    }}</strong>
    <button class="search" aria-label="搜索菜单" @click="show">
      <el-icon><Search /></el-icon><span v-if="!mobile">搜索菜单</span><kbd v-if="!mobile">{{ shortcut }}</kbd>
    </button>
    <el-dropdown trigger="click">
      <button class="account">
        <el-avatar :size="30" :src="user.userInfo?.avatar">{{ name.slice(0, 1) }}</el-avatar
        ><span v-if="!mobile">{{ name }}</span
        ><el-icon><ArrowDown /></el-icon>
      </button>
      <template #dropdown
        ><el-dropdown-menu>
          <el-dropdown-item @click="router.push('/profile')">编辑资料</el-dropdown-item>
          <el-dropdown-item divided @click="logout">退出登录</el-dropdown-item>
        </el-dropdown-menu></template
      >
    </el-dropdown>
  </header>
  <el-dialog
    v-model="visible"
    title="搜索菜单"
    width="min(560px,92vw)"
    top="10vh"
    append-to-body
    @opened="input?.focus()"
  >
    <el-input
      ref="input"
      v-model="query"
      clearable
      size="large"
      placeholder="输入功能、分组或路径"
      :prefix-icon="Search"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter="enter"
    />
    <div ref="resultList" class="results">
      <p v-if="!results.length">没有匹配的菜单，请尝试其他关键词</p>
      <button
        v-for="(page, i) in results"
        :key="page.path"
        :class="{ selected: i === index }"
        @click="go(page.path)"
      >
        {{ page.title }}<small>{{ page.context }}</small>
      </button>
    </div>
  </el-dialog>
</template>
<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Expand, Fold, Search, ArrowDown } from '@element-plus/icons-vue'
import Breadcrumb from '@/components/Breadcrumb.vue'
import { useUserStore } from '@/store/user'
import { useNavigation } from '@/store/navigation'
import { searchPages } from '@/config/menu'
import { redirectToSsoLogin } from '@/utils/ssoRedirect'
defineProps<{ mobile: boolean }>()
const emit = defineEmits(['toggle'])
const user = useUserStore(),
  nav = useNavigation(),
  route = useRoute(),
  router = useRouter()
const name = computed(() => user.userInfo?.nickname || user.userInfo?.username || 'Wristo')
async function logout() {
  if (await user.logout()) redirectToSsoLogin('dashboard')
}
const visible = ref(false),
  query = ref(''),
  index = ref(0),
  input = ref<HTMLInputElement>()
const resultList = ref<HTMLElement>()
const shortcut = /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'
const results = computed(() => searchPages(query.value))
function show() {
  query.value = ''
  index.value = 0
  visible.value = true
  nextTick(() => input.value?.focus())
}
function key(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    show()
  }
}
onMounted(() => window.addEventListener('keydown', key))
onUnmounted(() => window.removeEventListener('keydown', key))
watch(query, () => {
  index.value = 0
  reveal()
})
function reveal() {
  nextTick(() => resultList.value?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' }))
}
function move(step: number) {
  const n = results.value.length
  if (n) {
    index.value = (index.value + step + n) % n
    reveal()
  }
}
function go(path: string) {
  visible.value = false
  router.push(path)
}
function enter(e: KeyboardEvent) {
  const page = results.value[index.value]
  if (page && !e.isComposing) {
    e.preventDefault()
    go(page.path)
  }
}
</script>
<style scoped>
header,
button {
  display: flex;
  align-items: center;
  gap: 10px;
  background: white;
  color: #34453f;
}
header {
  position: sticky;
  top: 0;
  z-index: 100;
  height: 56px;
  padding: 0 20px;
  border-bottom: 1px solid var(--line);
  font-size: 14px;
}
button {
  cursor: pointer;
  border: 0;
  padding: 7px;
  font-size: 14px;
}
button:hover,
.selected {
  background: #e6f6ef;
  color: var(--accent);
}
header :deep(.breadcrumb-nav) {
  min-width: 0;
  border: 0;
  overflow: auto;
  padding: 0;
}
header :deep(.breadcrumb-list) {
  flex-wrap: nowrap;
  white-space: nowrap;
}
.el-icon {
  font-size: 18px;
}
.search {
  margin-left: auto;
  border: 1px solid var(--line);
  color: #63746c;
  border-radius: 8px;
  font-size: 13px;
  padding: 6px 10px;
}
kbd {
  margin-left: 40px;
  font: 12px monospace;
}
.account span {
  max-width: 110px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.account .el-icon {
  font-size: 12px;
}
.results {
  margin-top: 12px;
  max-height: 52vh;
  overflow: auto;
}
.results button {
  width: 100%;
  justify-content: space-between;
  padding: 12px;
  text-align: left;
}
small {
  color: #63746c;
  text-align: right;
}
@media (max-width: 768px) {
  header {
    padding: 0 10px;
  }
}
</style>
