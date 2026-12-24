<template>
  <div class="categories-page" v-loading="loading">
    <div class="heading"><div><h2>分类管理</h2><p>拖动左侧手柄调整展示顺序，松手后自动保存。点击分类名称查看详情。</p></div><el-button type="primary" plain @click="$router.push('/website/device-picks')">设备分类推荐</el-button><el-button type="primary" :disabled="loading" @click="editor?.open()">新增分类</el-button></div>
    <div class="table-scroll">
      <table class="category-table">
        <thead><tr><th aria-label="排序"></th><th>封面</th><th>分类名称</th><th>Slug</th><th>状态</th><th>操作</th></tr></thead>
        <draggable v-model="categories" tag="tbody" item-key="id" handle=".drag-handle" :disabled="loading || deletingId !== null" :animation="180" ghost-class="drag-ghost" :scroll-sensitivity="70" :scroll-speed="12" @start="beforeDrag = [...categories]" @end="finishDrag">
          <template #item="{ element: row, index }">
            <tr :id="`category-${row.id}`">
              <td><button class="drag-handle" :aria-label="`拖动排序：${row.nameZh || row.name}`" :disabled="loading">⠿</button></td>
              <td><el-image v-if="cover(row)" :src="thumbnail(cover(row))" @error="retryOriginal(cover(row))" loading="lazy" class="cover" fit="contain" /><span v-else class="muted">未设置</span></td>
              <td><router-link :to="`/website/categories/${row.id}`" @click="remember(row.id)">{{ row.nameZh || row.name }}</router-link><div class="muted" v-if="row.nameZh">{{ row.name }}</div><el-tag v-if="row.slug === 'whole'" size="small" type="info">系统入口</el-tag></td>
              <td>{{ row.slug }}</td><td><el-tag :type="row.isActive === 1 ? 'success' : 'info'">{{ row.isActive === 1 ? '网站展示' : '网站隐藏' }}</el-tag></td>
              <td><el-button link type="primary" :disabled="loading" @click="editor?.open(row)">编辑</el-button>
                <el-dropdown trigger="click" :disabled="loading || deletingId !== null" @command="command($event, row, index)"><el-button link :disabled="loading || deletingId !== null">更多</el-button><template #dropdown><el-dropdown-menu>
                  <el-dropdown-item command="up" :disabled="index === 0">上移</el-dropdown-item><el-dropdown-item command="down" :disabled="index === categories.length - 1">下移</el-dropdown-item>
                  <el-dropdown-item command="delete" divided :disabled="row.slug === 'whole'">彻底删除</el-dropdown-item>
                </el-dropdown-menu></template></el-dropdown>
              </td>
            </tr>
          </template>
        </draggable>
      </table>
      <el-empty v-if="!loading && !categories.length" description="暂无分类" />
    </div>
    <CategoryEditDialog ref="editor" @saved="fetchCategories" />
  </div>
</template>
<script setup lang="ts">

import { ref, onMounted, nextTick } from 'vue'
import draggable from 'vuedraggable'
import { ElMessage, ElMessageBox } from 'element-plus'
import { fetchCategoryCatalog, permanentlyDeleteCategory, moveCategoryOrder } from '@/api/category'
import type { Category } from '@/types/category'
import { useCategoryThumbnail } from '@/composables/useCategoryThumbnail'
import CategoryEditDialog from '@/components/category/CategoryEditDialog.vue'
import { categoryCover as cover } from '@/utils/categoryDisplay'
const { thumbnail, retryOriginal } = useCategoryThumbnail()
const categories = ref<Category[]>([]), loading = ref(false), deletingId = ref<number | null>(null)
const editor = ref<InstanceType<typeof CategoryEditDialog>>()
let beforeDrag: Category[] = []
function remember(id: number) { sessionStorage.setItem('category-list-anchor', String(id)) }
async function fetchCategories() {
  loading.value = true
  try { categories.value = (await fetchCategoryCatalog()).map(c => ({ ...c, nameZh: c.nameI18n?.zh || '' })).sort((a,b) => b.sort-a.sort || b.id-a.id) }
  catch { ElMessage.error('获取分类失败') } finally { loading.value = false }
}
async function persistMove(index: number, previous: Category[]) {
  loading.value = true
  const item = categories.value[index]
  try {
    const r = await moveCategoryOrder(item.id, { previousId: categories.value[index - 1]?.id ?? null, nextId: categories.value[index + 1]?.id ?? null })
    if (r.code !== 0 || !r.data) throw new Error(r.msg)
    const sorts = new Map(r.data.sorts.map(entry => [entry.id, entry.sort]))
    categories.value.forEach(c => { if (sorts.has(c.id)) c.sort = sorts.get(c.id)! })
    ElMessage.success('顺序已保存')
  } catch { categories.value = previous; ElMessage.error('调整顺序失败，已恢复原顺序') }
  finally { loading.value = false }
}
function finishDrag(event: { oldIndex?: number; newIndex?: number }) {
  if (event.newIndex != null && event.oldIndex !== event.newIndex) void persistMove(event.newIndex, beforeDrag)
}
function command(action: string, row: Category, index: number) {
  if (loading.value || deletingId.value !== null) return
  if (action === 'delete') { void remove(row); return }
  const target = index + (action === 'up' ? -1 : 1)
  if (target < 0 || target >= categories.value.length) return
  const previous = [...categories.value]
  categories.value.splice(index, 1); categories.value.splice(target, 0, row)
  void persistMove(target, previous)
}
async function remove(row: Category) {
  if (row.slug === 'whole' || deletingId.value !== null) return
  deletingId.value = row.id
  try {
    await ElMessageBox.confirm(
      `确定彻底删除分类「${row.nameZh || row.name}」？分类及其全部表盘关联、旧链接别名将永久删除，无法恢复。表盘、标签和图片资源会保留。`,
      '彻底删除分类',
      { type: 'warning', confirmButtonText: '彻底删除', cancelButtonText: '取消', confirmButtonClass: 'el-button--danger', closeOnClickModal: false },
    )
    const r = await permanentlyDeleteCategory(row.id)
    if (r.code !== 0 || r.data !== true) throw new Error(r.msg || '彻底删除分类失败')
    ElMessage.success('分类已彻底删除')
    await fetchCategories()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '彻底删除分类失败')
    }
  } finally {
    deletingId.value = null
  }
}

onMounted(async () => {
  await fetchCategories(); await nextTick()
  const anchor = sessionStorage.getItem('category-list-anchor')
  if (anchor) { document.getElementById(`category-${anchor}`)?.scrollIntoView({ block: 'center' }); sessionStorage.removeItem('category-list-anchor') }
})
</script>
<style scoped>
.categories-page { padding:24px }.heading { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:24px }.heading p,.muted { color:var(--el-text-color-secondary); font-size:13px }.table-scroll { overflow-x:auto }.category-table { width:100%; min-width:720px; border-collapse:collapse; text-align:left }.category-table th { background:var(--el-fill-color-light); color:var(--el-text-color-secondary) }.category-table td,.category-table th { padding:14px 16px; border-bottom:1px solid var(--el-border-color-lighter) }.category-table a { color:var(--el-color-primary); text-decoration:none; font-weight:600 }.cover { width:64px; height:64px; border-radius:50%; overflow:hidden }.drag-handle { cursor:grab; border:0; background:none; color:var(--el-text-color-secondary); font-size:26px; touch-action:none }.drag-handle:active { cursor:grabbing }.drag-ghost { opacity:.4; background:var(--el-color-primary-light-9) }
</style>
