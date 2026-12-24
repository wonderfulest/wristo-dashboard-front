<template>
  <main class="category-detail" v-loading="loading">
    <el-breadcrumb separator="/"><el-breadcrumb-item :to="{ path: '/website/categories' }">分类管理</el-breadcrumb-item><el-breadcrumb-item>{{ category?.nameI18n?.zh || category?.name || '分类详情' }}</el-breadcrumb-item></el-breadcrumb>
    <el-result v-if="error" icon="error" title="无法加载分类" :sub-title="error"><template #extra><el-button @click="load">重试</el-button><el-button @click="router.push('/website/categories')">返回列表</el-button></template></el-result>
    <template v-else-if="category">
      <header class="heading">
        <div><h1>{{ category.nameI18n?.zh || category.name }} <el-tag :type="category.isActive === 1 ? 'success' : 'info'">{{ category.isActive === 1 ? '网站展示' : '网站隐藏' }}</el-tag></h1><p>{{ category.name }} · {{ category.slug }} · ID {{ category.id }}</p></div>
        <div class="actions"><el-button @click="editor?.open(category)">编辑分类</el-button><el-link :href="`https://wristo.io/categories/${encodeURIComponent(category.slug)}`" target="_blank" rel="noopener noreferrer" type="primary">查看网站分类页 ↗</el-link></div>
      </header>
      <el-alert v-if="category.slug === 'whole'" title="系统入口：展示全部应用，不使用普通分类关联。" type="info" :closable="false" show-icon />
      <div class="stats" v-loading="statsLoading">
        <el-card v-for="item in stats" :key="item.label" shadow="never"><span class="muted">{{ item.label }}</span><strong>{{ item.value ?? '—' }}</strong></el-card>
      </div>
      <el-alert v-if="statsError" :title="statsError" type="error" :closable="false"><el-button link @click="loadStats">重试统计</el-button></el-alert>
      <el-tabs v-model="tab">
        <el-tab-pane label="关联应用" name="apps">
          <div class="toolbar"><el-input v-model="keyword" placeholder="应用名称或 appId" clearable @keyup.enter="search" @clear="search" /><el-select v-model="status" placeholder="全部状态" clearable @change="search"><el-option label="已发布" :value="1" /><el-option label="未发布" :value="0" /></el-select><el-button type="primary" @click="search">搜索</el-button><el-button @click="manage">管理关联应用</el-button></div>
          <el-alert v-if="productsError" :title="productsError" type="error" :closable="false"><el-button link @click="loadProducts">重试</el-button></el-alert>
          <el-table v-loading="productsLoading" :data="products" row-key="appId" empty-text="暂无关联应用，可通过「管理关联应用」进行调整">
            <el-table-column label="应用" min-width="280"><template #default="{ row }"><div class="app-info"><el-image v-if="row.garminImageUrl || row.rawImageUrl" :src="row.garminImageUrl || row.rawImageUrl" fit="contain" /><div><a :href="`https://studio.wristo.io/faces/${row.appId}`" target="_blank" rel="noopener noreferrer">{{ row.name }}</a><div class="muted">appId: {{ row.appId }}</div></div></div></template></el-table-column>
            <el-table-column label="发布状态" width="140"><template #default="{ row }"><el-tag :type="row.status === 1 ? 'success' : 'info'">{{ row.status === 1 ? '已发布' : row.status === 0 ? '未发布' : '未知' }}</el-tag></template></el-table-column>
            <el-table-column prop="createdAt" label="创建时间" min-width="180" />
          </el-table>
          <el-pagination class="pagination" v-model:current-page="page" :page-size="20" :total="total" layout="total, prev, pager, next" @current-change="loadProducts" />
        </el-tab-pane>
        <el-tab-pane label="分类信息与素材" name="info">
          <el-descriptions title="基本信息" :column="2" border><el-descriptions-item label="默认名称">{{ category.name }}</el-descriptions-item><el-descriptions-item label="Slug">{{ category.slug }}</el-descriptions-item><el-descriptions-item v-for="(name, locale) in category.nameI18n" :key="locale" :label="String(locale)">{{ name || '未设置' }}</el-descriptions-item></el-descriptions>
          <div class="assets"><el-card v-for="asset in assets" :key="asset.label" shadow="never"><template #header>{{ asset.label }}</template><el-image v-if="asset.url" :src="thumbnail(asset.url)" @error="retryOriginal(asset.url)" loading="lazy" :preview-src-list="[asset.url]" preview-teleported fit="contain" /><el-empty v-else description="未设置"><el-button link type="primary" @click="editor?.open(category)">编辑素材</el-button></el-empty></el-card></div>
          <h3>分类卡片预览</h3><div class="previews"><div v-for="theme in themes" :key="theme" class="preview-panel" :class="theme"><div class="card-preview" :style="{ color: cardColor(theme) }"><img v-if="cardImage(theme)" :src="thumbnail(cardImage(theme))" @error="retryOriginal(cardImage(theme))" loading="lazy" alt="分类卡片预览" /><div class="shade" :style="{ background: `linear-gradient(to bottom, rgba(0,0,0,${cardOpacity(theme)}), transparent 65%)` }" /><div class="copy"><strong>{{ category.nameI18n?.zh || category.name }}</strong><p>{{ category.cardStyle?.subtitleI18n?.zh || category.cardStyle?.subtitleI18n?.en }}</p></div><span class="arrow">›</span></div><p>{{ theme === 'light' ? '浅色主题' : '深色主题' }}</p></div></div>
        </el-tab-pane>
      </el-tabs>
    </template>
    <CategoryEditDialog ref="editor" @saved="load" />
  </main>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getCategory } from '@/api/category'
import { fetchProductPage } from '@/api/products'
import type { Category } from '@/types/category'
import type { Product } from '@/types/product'
import { useCategoryThumbnail } from '@/composables/useCategoryThumbnail'
import CategoryEditDialog from '@/components/category/CategoryEditDialog.vue'
import { categoryImageUrl as imageUrl, categoryCover } from '@/utils/categoryDisplay'
const { thumbnail, retryOriginal } = useCategoryThumbnail()
const route = useRoute(), router = useRouter(), editor = ref<InstanceType<typeof CategoryEditDialog>>()
const category = ref<Category>(), loading = ref(false), error = ref(''), tab = ref('apps')
const products = ref<Product[]>([]), productsLoading = ref(false), productsError = ref(''), keyword = ref(''), status = ref<number>(), page = ref(1), total = ref(0)
const counts = ref<(number | null)[]>([null, null, null]), statsLoading = ref(false), statsError = ref('')
let generation = 0, productRequest = 0, statsRequest = 0
const themes = ['light', 'dark'] as const
const stats = computed(() => [category.value?.slug === 'whole' ? '全部应用' : '关联应用总数', '已发布', '未发布'].map((label, i) => ({ label, value: counts.value[i] })))
const assets = computed(() => category.value ? [{ label: 'Hero', url: imageUrl(category.value.hero) }, { label: 'Banner', url: imageUrl(category.value.banner) }, { label: '浅色分类卡片', url: imageUrl(category.value.cardLightImage) }, { label: '深色分类卡片', url: imageUrl(category.value.cardDarkImage) }] : [])
const scope = () => category.value?.slug === 'whole' ? {} : { categoryId: category.value!.id }
const cardImage = (theme: 'light' | 'dark') => category.value ? imageUrl(theme === 'light' ? category.value.cardLightImage : category.value.cardDarkImage) || imageUrl(theme === 'light' ? category.value.cardDarkImage : category.value.cardLightImage) || categoryCover(category.value) : ''
const cardColor = (theme: 'light' | 'dark') => (theme === 'light' ? category.value?.cardStyle?.lightTextColor : category.value?.cardStyle?.darkTextColor) || '#ffffff'
const cardOpacity = (theme: 'light' | 'dark') => (theme === 'light' ? category.value?.cardStyle?.lightOverlayOpacity : category.value?.cardStyle?.darkOverlayOpacity) ?? 0.35
function manage() { router.push({ path: '/products', query: scope() }) }
function search() { page.value = 1; void loadProducts() }
async function loadProducts() {
  if (!category.value) return
  const request = ++productRequest, current = generation
  productsLoading.value = true; productsError.value = ''
  const term = keyword.value.trim()
  try {
    const result = await fetchProductPage({ ...scope(), pageNum: page.value, pageSize: 20, status: status.value, ...(term ? /^\d+$/.test(term) ? { appId: Number(term) } : { name: term } : {}) })
    if (current !== generation || request !== productRequest) return
    if (result.code !== 0 || !result.data) throw new Error(result.msg || '加载应用失败')
    products.value = result.data.list; total.value = result.data.total
  } catch (e) { if (current === generation && request === productRequest) { products.value = []; total.value = 0; productsError.value = e instanceof Error ? e.message : '加载应用失败' } }
  finally { if (current === generation && request === productRequest) productsLoading.value = false }
}
async function loadStats() {
  if (!category.value) return
  const current = generation, request = ++statsRequest
  statsLoading.value = true; statsError.value = ''; counts.value = [null, null, null]
  try {
    const results = await Promise.all([undefined, 1, 0].map(status => fetchProductPage({ ...scope(), status, pageNum: 1, pageSize: 1 })))
    if (current !== generation || request !== statsRequest) return
    if (results.some(r => r.code !== 0 || !r.data)) throw new Error('应用数量加载失败')
    counts.value = results.map(r => r.data!.total)
  } catch { if (current === generation && request === statsRequest) statsError.value = '应用数量加载失败，请重试' }
  finally { if (current === generation && request === statsRequest) statsLoading.value = false }
}
async function load() {
  const current = ++generation
  loading.value = true; error.value = ''; category.value = undefined; products.value = []; counts.value = [null, null, null]
  try {
    const id = Number(route.params.id)
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('分类 ID 无效')
    const result = await getCategory(id)
    if (current !== generation) return
    if (result.code !== 0 || !result.data) throw new Error(result.msg || '分类不存在或已删除')
    category.value = { ...result.data, nameZh: result.data.nameI18n?.zh || '' }
    await Promise.all([loadProducts(), loadStats()])
  } catch (e) { if (current === generation) error.value = e instanceof Error ? e.message : '加载失败' }
  finally { if (current === generation) loading.value = false }
}
watch(() => route.params.id, () => { page.value = 1; keyword.value = ''; status.value = undefined; tab.value = 'apps'; void load() }, { immediate: true })
</script>
<style scoped>
.category-detail { padding:24px }.heading { display:flex; align-items:center; justify-content:space-between; gap:24px; margin:24px 0 }.heading h1 { font-size:26px; margin:0 0 10px }.heading p,.muted { color:var(--el-text-color-secondary); font-size:13px }.actions,.toolbar { display:flex; align-items:center; gap:12px }.stats { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; margin:24px 0 }.stats strong { display:block; font-size:30px; margin-top:12px }.toolbar { margin:16px 0; flex-wrap:wrap }.toolbar .el-input { width:260px }.toolbar .el-select { width:140px }.app-info { display:flex; align-items:center; gap:14px }.app-info .el-image { width:56px; height:56px }.app-info a { color:var(--el-color-primary); text-decoration:none }.pagination { margin:20px 0; justify-content:flex-end }.assets { display:grid; grid-template-columns:repeat(2,1fr); gap:20px; margin-top:24px }.assets .el-image { width:100%; height:220px }.previews { display:grid; grid-template-columns:repeat(2,1fr); gap:20px }.preview-panel { padding:20px; border-radius:12px; background:#f2f3f5 }.preview-panel.dark { background:#15171a; color:white }.card-preview { aspect-ratio:10/9; position:relative; overflow:hidden; border-radius:16px; background:#666 }.card-preview img,.shade { position:absolute; inset:0; width:100%; height:100%; object-fit:cover }.copy { position:relative; padding:24px }.copy strong { font-size:24px }.arrow { position:absolute; bottom:20px; right:24px; font-size:32px }@media(max-width:760px) { .heading { align-items:flex-start; flex-direction:column }.assets,.previews { grid-template-columns:1fr }.stats { gap:8px }.category-detail { padding:16px } }
</style>
