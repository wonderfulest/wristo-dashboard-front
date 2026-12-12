<template>
  <router-link class="page-link" :to="page.path!" @click="emit('navigate')">{{ page.title }}</router-link>
  <button
    class="pin"
    :aria-label="(pinned ? '取消收藏' : '收藏') + page.title"
    :aria-pressed="pinned"
    @click.stop="nav.toggle(page.path!)"
    @keydown.stop
  >
    <el-icon><StarFilled v-if="pinned" /><Star v-else /></el-icon>
  </button>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { Star, StarFilled } from '@element-plus/icons-vue'
import type { SubMenuItem } from '@/config/menu'
import { useNavigation } from '@/store/navigation'
const props = defineProps<{ page: SubMenuItem }>()
const emit = defineEmits(['navigate'])
const nav = useNavigation()
const pinned = computed(() => nav.favorites.includes(props.page.path!))
</script>
<style scoped>
.page-link {
  flex: 1;
  color: inherit;
  font-size: 13px;
}
.pin {
  display: grid;
  place-items: center;
  background: none;
  color: #82938b;
  border: none;
  cursor: pointer;
  padding: 4px;
}
.pin .el-icon {
  font-size: 15px;
  width: 16px;
  margin: 0;
}
.pin[aria-pressed='true'] {
  color: #b87309;
}
@media (hover: hover) {
  .el-menu-item:not(:hover) .pin:not(:focus)[aria-pressed='false'] {
    opacity: 0;
  }
}
</style>
