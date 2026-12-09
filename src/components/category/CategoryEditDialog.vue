<template>
    <el-dialog v-model="visible" :title="form.id ? '编辑分类' : '新增分类'" width="min(900px,95vw)" :close-on-click-modal="!busy" :close-on-press-escape="!busy" :show-close="!busy">
      <el-form ref="formRef" :model="form" label-width="110px" :disabled="saving" :rules="rules">
        <el-form-item label="中文名"><el-input v-model.trim="form.nameZh" /></el-form-item>
        <el-form-item label="默认名称" prop="name"><el-input v-model.trim="form.name" /></el-form-item>
        <el-form-item label="Slug" prop="slug"><el-input v-model.trim="form.slug" :disabled="!!form.id" /></el-form-item>
        <el-form-item label="网站展示"><el-switch v-model="form.isActive" :active-value="1" :inactive-value="0" /></el-form-item>
        <el-form-item label="Hero"><ImageUpload v-model="heroId" :preview-url="imageUrl(form.hero)" aspect-code="hero" :max-size-m-b="2" @uploaded="form.hero = $event" @uploading="heroUploading = $event" /></el-form-item>
        <el-form-item label="Banner"><ImageUpload v-model="bannerId" :preview-url="imageUrl(form.banner)" aspect-code="banner" :max-size-m-b="2" @uploaded="form.banner = $event" @uploading="bannerUploading = $event" /></el-form-item>
        <CategoryCardEditor v-model="cardStyle" :name="form.name" :name-i18n="{ ...form.nameI18n, zh: form.nameZh || '', en: form.name }" :count="form.appCount" :light-image="form.cardLightImage" :dark-image="form.cardDarkImage" :fallback-url="cover(form)" @uploading="cardUploading = $event" />
      </el-form>
      <template #footer><el-button :disabled="busy" @click="visible = false">取消</el-button><el-button type="primary" :loading="saving" :disabled="uploading" @click="save">保存</el-button></template>
    </el-dialog>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { createCategory, updateCategory } from '@/api/category'
import type { Category, CategoryCardStyle } from '@/types/category'
import type { ImageVO } from '@/types/image'
import CategoryCardEditor from '@/components/category/CategoryCardEditor.vue'
import ImageUpload from '@/components/common/ImageUpload.vue'
const visible = ref(false), saving = ref(false)
const emit = defineEmits<{ (e: 'saved'): void }>()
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
function edit(row?: Category) { form.value = row ? JSON.parse(JSON.stringify(row)) : empty(); visible.value = true }
async function save() {
  if (busy.value || !(await formRef.value?.validate().catch(() => false))) return
  saving.value = true
  try {
    const { name, nameZh, slug, sort, isActive, heroId, bannerId, cardStyle, nameI18n } = form.value
    const payload = { name, slug, sort, isActive, heroId: heroId ?? null, bannerId: bannerId ?? null, cardStyle: cardStyle || {}, nameI18n: { ...nameI18n, zh: nameZh || '', en: name } }
    const r = form.value.id ? await updateCategory(form.value.id, payload) : await createCategory(payload)
    if (r.code !== 0) throw new Error(r.msg)
    visible.value = false; ElMessage.success('分类已保存'); emit('saved')
  } catch { ElMessage.error('保存分类失败') } finally { saving.value = false }
}

defineExpose({ open: edit })
</script>
