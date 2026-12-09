<template>
  <div class="categories-page">
    <div class="heading"><div><h2>分类管理</h2><p>分类与标签独立维护。每个表盘最多 3 个分类；「全部表盘」是系统入口。</p></div><el-button type="primary" @click="edit()">新增分类</el-button></div>
    <el-table v-loading="loading" :data="categories" row-key="id">
      <TableActionColumn><template #default="{ row, $index }">
        <el-button link @click="edit(row)">编辑</el-button>
        <el-button link @click="router.push({ path: '/products', query: { categoryId: row.id } })">关联表盘</el-button>
        <el-button link :disabled="$index === 0 || loading" @click="move($index, -1)">上移</el-button>
        <el-button link :disabled="$index === categories.length - 1 || loading" @click="move($index, 1)">下移</el-button>
        <el-button link type="danger" :disabled="row.slug === 'whole' || deletingId !== null" :loading="deletingId === row.id" @click="remove(row)">彻底删除</el-button>
      </template></TableActionColumn>
      <el-table-column prop="nameZh" label="中文名" /><el-table-column prop="name" label="默认名称" /><el-table-column prop="slug" label="Slug" />
      <el-table-column prop="appCount" label="关联表盘" /><el-table-column prop="sort" label="展示顺序" />
      <el-table-column label="状态"><template #default="{ row }">{{ row.isActive === 1 ? '网站展示' : '网站隐藏' }}</template></el-table-column>
      <el-table-column label="封面"><template #default="{ row }"><el-image v-if="cover(row)" :src="cover(row)" style="width:64px;height:48px" fit="cover" /></template></el-table-column>
    </el-table>
    <el-dialog v-model="visible" :title="form.id ? '编辑分类' : '新增分类'" width="min(900px,95vw)" :close-on-click-modal="!busy" :close-on-press-escape="!busy" :show-close="!busy">
      <el-form ref="formRef" :model="form" label-width="110px" :disabled="saving" :rules="rules">
        <el-form-item label="中文名"><el-input v-model.trim="form.nameZh" /></el-form-item>
        <el-form-item label="默认名称" prop="name"><el-input v-model.trim="form.name" /></el-form-item>
        <el-form-item label="Slug" prop="slug"><el-input v-model.trim="form.slug" :disabled="!!form.id" /></el-form-item>
        <el-form-item label="网站展示"><el-switch v-model="form.isActive" :active-value="1" :inactive-value="0" /></el-form-item>
        <el-form-item label="展示顺序"><el-input-number v-model="form.sort" /></el-form-item>
        <el-form-item label="Hero"><ImageUpload v-model="heroId" :preview-url="imageUrl(form.hero)" aspect-code="hero" :max-size-m-b="2" @uploaded="form.hero = $event" @uploading="heroUploading = $event" /></el-form-item>
        <el-form-item label="Banner"><ImageUpload v-model="bannerId" :preview-url="imageUrl(form.banner)" aspect-code="banner" :max-size-m-b="2" @uploaded="form.banner = $event" @uploading="bannerUploading = $event" /></el-form-item>
        <CategoryCardEditor v-model="cardStyle" :name="form.name" :name-i18n="{ ...form.nameI18n, zh: form.nameZh || '', en: form.name }" :count="form.appCount" :light-image="form.cardLightImage" :dark-image="form.cardDarkImage" :fallback-url="cover(form)" @uploading="cardUploading = $event" />
      </el-form>
      <template #footer><el-button :disabled="busy" @click="visible = false">取消</el-button><el-button type="primary" :loading="saving" :disabled="uploading" @click="save">保存</el-button></template>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { fetchCategoryCatalog, createCategory, updateCategory, permanentlyDeleteCategory, moveCategoryOrder } from '@/api/category'
import type { Category, CategoryCardStyle } from '@/types/category'
import type { ImageVO } from '@/types/image'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import CategoryCardEditor from '@/components/category/CategoryCardEditor.vue'
import ImageUpload from '@/components/common/ImageUpload.vue'
const router = useRouter(), categories = ref<Category[]>([]), loading = ref(false), saving = ref(false), visible = ref(false)
const deletingId = ref<number | null>(null)
const empty = (): Category => ({ id: 0, name: '', nameZh: '', slug: '', sort: 0, isActive: 1, cardStyle: {} })
const form = ref<Category>(empty()), formRef = ref<FormInstance>()
const heroUploading = ref(false), bannerUploading = ref(false), cardUploading = ref(false)
const uploading = computed(() => heroUploading.value || bannerUploading.value || cardUploading.value), busy = computed(() => saving.value || uploading.value)
const heroId = computed({ get: () => form.value.heroId ?? undefined, set: (v: number | undefined) => { form.value.heroId = v ?? null; if (!v) form.value.hero = null } })
const bannerId = computed({ get: () => form.value.bannerId ?? undefined, set: (v: number | undefined) => { form.value.bannerId = v ?? null; if (!v) form.value.banner = null } })
const cardStyle = computed({ get: (): CategoryCardStyle => form.value.cardStyle || {}, set: (v: CategoryCardStyle) => { form.value.cardStyle = v } })
const rules: FormRules = { name: [{ required: true, message: '请输入默认名称' }], slug: [{ required: true, message: '请输入 slug' }, { pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, message: '仅支持小写字母、数字和连字符' }] }
const imageUrl = (i?: ImageVO | null) => i?.url || i?.previewUrl || i?.formats?.thumbnail?.url || ''
const cover = (c: Category) => imageUrl(c.hero) || imageUrl(c.banner) || imageUrl(c.cardLightImage) || imageUrl(c.cardDarkImage)
async function fetchCategories() { loading.value = true; try { const items = await fetchCategoryCatalog(); categories.value = items.map(c => ({ ...c, nameZh: c.nameI18n?.zh || '' })).sort((a,b) => b.sort - a.sort || b.id - a.id) } catch { ElMessage.error('获取分类失败') } finally { loading.value = false } }
function edit(row?: Category) { form.value = row ? JSON.parse(JSON.stringify(row)) : empty(); visible.value = true }
async function save() {
  if (busy.value || !(await formRef.value?.validate().catch(() => false))) return
  saving.value = true
  try {
    const { name, nameZh, slug, sort, isActive, heroId, bannerId, cardStyle, nameI18n } = form.value
    const payload = { name, slug, sort, isActive, heroId: heroId ?? null, bannerId: bannerId ?? null, cardStyle: cardStyle || {}, nameI18n: { ...nameI18n, zh: nameZh || '', en: name } }
    const r = form.value.id ? await updateCategory(form.value.id, payload) : await createCategory(payload)
    if (r.code !== 0) throw new Error(r.msg)
    visible.value = false; ElMessage.success('分类已保存'); await fetchCategories()
  } catch { ElMessage.error('保存分类失败') } finally { saving.value = false }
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
async function move(index: number, direction: number) {
  const next = [...categories.value], [item] = next.splice(index, 1), target = index + direction
  next.splice(target, 0, item); loading.value = true
  try { const r = await moveCategoryOrder(item.id, { previousId: next[target - 1]?.id ?? null, nextId: next[target + 1]?.id ?? null }); if (r.code !== 0) throw new Error(r.msg); await fetchCategories() } catch { ElMessage.error('调整顺序失败') } finally { loading.value = false }
}
onMounted(fetchCategories)
</script>
<style scoped>.categories-page { padding:24px }.heading { display:flex; justify-content:space-between; align-items:center; margin-bottom:24px }.heading p { color:var(--el-text-color-secondary) }</style>
