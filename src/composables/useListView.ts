import { reactive, watch } from 'vue'
import { useUserStore } from '@/store/user'
import { ElMessage } from 'element-plus'

export interface ListPreferences {
  density: 'small' | 'default' | 'large'
  hidden: string[]
  size: number
  views: { name: string; filters: Record<string, unknown> }[]
}

export function useListView(scope: string, columns: string[]) {
  const user = useUserStore()
  const prefs = reactive<ListPreferences>({ density: 'default', hidden: [], size: 10, views: [] })
  let key = ''
  watch(
    () => user.userInfo?.id,
    (id) => {
      key = id == null ? '' : 'wristo:list:v1:' + id + ':' + scope
      let data: Partial<ListPreferences> = {}
      try {
        if (key) data = JSON.parse(localStorage.getItem(key) || '{}')
      } catch {}
      prefs.size = [10, 20, 50, 100].includes(data?.size ?? 0) ? data.size! : 10
      prefs.density = ['small', 'default', 'large'].includes(data?.density ?? '') ? data.density! : 'default'
      prefs.hidden = columns.filter((c) => Array.isArray(data?.hidden) && data.hidden.includes(c))
      prefs.views = Array.isArray(data?.views)
        ? data.views.filter((v: any) => typeof v?.name === 'string' && v.filters && typeof v.filters === 'object')
        : []
    },
    { immediate: true, flush: 'sync' },
  )
  watch(prefs, () => {
    try {
      if (key) localStorage.setItem(key, JSON.stringify(prefs))
    } catch {
      ElMessage.warning('当前浏览器无法保存列表偏好')
    }
  })
  return { prefs, columns, visible: (column: string) => !prefs.hidden.includes(column) }
}
