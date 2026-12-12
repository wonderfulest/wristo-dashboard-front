import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { useUserStore } from './user'
import { menuPages } from '@/config/menu'

export const useNavigation = defineStore('navigation', () => {
  const user = useUserStore()
  const favorites = ref<string[]>([])
  const recent = ref<string[]>([])
  const collapsed = ref(false)
  let storageKey = ''
  const valid = (paths: unknown) =>
    Array.isArray(paths)
      ? menuPages
          .filter((p) => paths.includes(p.path))
          .map((p) => p.path)
          .sort((a, b) => paths.indexOf(a) - paths.indexOf(b))
      : []
  watch(
    () => user.userInfo?.id,
    (id) => {
      storageKey = id == null ? '' : 'wristo-dashboard:nav:' + id
      let data
      try {
        if (storageKey) data = JSON.parse(localStorage.getItem(storageKey) || '{}')
      } catch {
        /* Private browsing */
      }
      favorites.value = valid(data?.favorites)
      recent.value = valid(data?.recent).slice(0, 10)
      collapsed.value = data?.collapsed === true
    },
    { immediate: true, flush: 'sync' },
  )
  watch([favorites, recent, collapsed], ([favorites, recent, collapsed]) => {
    try {
      if (storageKey) localStorage.setItem(storageKey, JSON.stringify({ favorites, recent, collapsed }))
    } catch {
      /* Keep session preferences */
    }
  })
  function toggle(path: string) {
    favorites.value = favorites.value.includes(path)
      ? favorites.value.filter((p) => p !== path)
      : [...favorites.value, path]
  }
  function visit(path: string) {
    if (menuPages.some((p) => p.path === path))
      recent.value = [path, ...recent.value.filter((p) => p !== path)].slice(0, 10)
  }
  return { favorites, recent, collapsed, toggle, visit }
})
