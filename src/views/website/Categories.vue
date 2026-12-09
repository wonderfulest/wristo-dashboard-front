<template>
  <div class="categories-container">
    <div class="header">
      <div>
        <p>各端共用一套平铺细分类；名称、排序、封面和数量由后台统一维护。</p>
      </div>
      <div class="header-actions">
        <el-button v-if="activeTab === 'public'" type="primary" :disabled="categorySortSaving" @click="handleAddCategory">
          新增分类
        </el-button>
        <el-button v-else-if="activeTab === 'tags'" type="primary" @click="handleAddTag">新增标签</el-button>
      </div>
    </div>

    <el-alert
      type="info"
      show-icon
      :closable="false"
      class="system-note"
      title="分类重构规则"
      description="默认名称用于缺少翻译时回退；中文、英文名称按客户端语言展示。分类封面优先使用配置图片，否则使用后台返回的代表表盘；全部表盘是独立浏览入口。"
    />

    <el-tabs v-model="activeTab" class="category-tabs">
      <el-tab-pane label="分类" name="public">
        <p class="sort-hint" role="status">{{ categorySortSaving ? '正在保存排序…' : '拖动左侧手柄调整顺序，松开后自动保存；也可聚焦手柄后按 ↑ / ↓ 调整。' }}</p>
        <el-table :data="publicCategories" row-key="id" style="width: 100%" v-loading="categoryLoading || categorySortSaving"
          @dragover="handleCategoryDragOver" @drop="handleCategoryDrop">
          <TableActionColumn>
            <template #default="{ row }">
              <el-button type="primary" link :disabled="categorySortSaving" @click="handleEditCategory(row)">编辑</el-button>
            </template>
          </TableActionColumn>

          <el-table-column label="拖动" width="64">
            <template #default="{ row, $index }">
              <button class="category-drag-handle" type="button"
                :draggable="!categoryLoading && !categorySortSaving && categoryOrderReady"
                :disabled="categoryLoading || categorySortSaving || !categoryOrderReady"
                :aria-label="`调整${publicSeriesName(row)}的排序`"
                title="拖动排序，或按上下方向键"
                @dragstart="startCategoryDrag($event, row.id)" @dragend="draggedCategoryId = null"
                @keydown.up.prevent="moveCategory($index, $index - 1)"
                @keydown.down.prevent="moveCategory($index, $index + 1)">⠿</button>
            </template>
          </el-table-column>

          <el-table-column prop="name" label="分类" min-width="180">
            <template #default="{ row }">
              <div class="name-cell">
                <strong>{{ publicSeriesName(row) }}</strong>
                <span>/categories/{{ row.slug }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="sort" label="排序" width="100" />
          <el-table-column label="应用数" width="110">
            <template #default="{ row }">{{ row.appCount ?? 0 }}</template>
          </el-table-column>
          <el-table-column label="公开展示" width="120">
            <template #default="{ row }">
              <el-switch
                v-model="row.isActive"
                :disabled="row.slug === 'whole' || categorySortSaving"
                :active-value="1"
                :inactive-value="0"
                @change="(val: number) => handleCategoryStatusChange(row, val)"
              />
            </template>
          </el-table-column>
          <el-table-column label="Hero" width="100">
            <template #default="{ row }">
              <ImagePreview :image="row.hero" :height="50" />
            </template>
          </el-table-column>
          <el-table-column label="iOS 卡片" min-width="160">
            <template #default="{ row }">
              <el-tag :type="row.cardStyle?.lightImageId && row.cardStyle?.darkImageId ? 'success' : 'info'">{{ row.cardStyle?.lightImageId && row.cardStyle?.darkImageId ? '深浅双主题' : row.cardStyle?.lightImageId || row.cardStyle?.darkImageId ? '单图复用' : '使用原有封面' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="说明" min-width="220">
            <template #default="{ row }">
              <span class="row-note">{{ publicSeriesNote(row.slug) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="标签" name="tags">
        <ListSearchPanel>
          <div class="list-search-field list-search-field--wide">
            <span class="list-search-label">中英文名称或 slug</span>
            <el-input aria-label="中英文名称或 slug" v-model.trim="tagQuery.keyword" clearable placeholder="搜索中英文名称或 slug" style="width: 240px" @keyup.enter="fetchTags" />
          </div>
          <div class="list-search-field">
            <span class="list-search-label">标签组</span>
            <el-select aria-label="标签组" v-model="tagQuery.tagGroup" clearable placeholder="标签组" style="width: 160px" @change="fetchTags">
              <el-option v-for="group in tagGroups" :key="group.value" :label="group.label" :value="group.value" />
            </el-select>
          </div>
          <div class="list-search-field">
            <span class="list-search-label">状态</span>
            <el-select aria-label="状态" v-model="tagQuery.status" clearable placeholder="状态" style="width: 120px" @change="fetchTags">
              <el-option label="启用" :value="1" />
              <el-option label="停用" :value="0" />
            </el-select>
          </div>
          <template #query>
            <el-button @click="fetchTags">刷新</el-button>
          </template>
        </ListSearchPanel>

        <el-alert title="标签由统一词库维护。Slug 创建后固定，标签组可调整；停用标签会从产品展示与可选词库中隐藏。" type="info" :closable="false" style="margin-bottom: 12px" />
        <el-table :data="tags" style="width: 100%" v-loading="tagLoading">
          <TableActionColumn>
            <template #default="{ row }">
              <el-button type="primary" link @click="handleEditTag(row)">编辑</el-button>
              <el-button type="warning" link @click="handleMergeTag(row)">合并</el-button>
            </template>
          </TableActionColumn>

          <el-table-column prop="nameZh" label="中文名称" min-width="120" />
          <el-table-column prop="name" label="标签" min-width="180">
            <template #default="{ row }">
              <div class="name-cell">
                <strong>{{ row.name }}</strong>
                <span>{{ row.slug }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="标签组" width="130">
            <template #default="{ row }">
              <el-tag :type="tagGroupType(row.tagGroup)">{{ tagGroupLabel(row.tagGroup) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="sort" label="排序" width="90" />
          <el-table-column label="应用数" width="110">
            <template #default="{ row }">{{ row.appCount ?? 0 }}</template>
          </el-table-column>
          <el-table-column prop="description" label="说明" min-width="240" show-overflow-tooltip />
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-switch
                v-model="row.status"
                :active-value="1"
                :inactive-value="0"
                @change="(val: number) => handleTagStatusChange(row, val)"
              />
            </template>
          </el-table-column>
        </el-table>

        <div class="pagination">
          <el-pagination
            v-model:current-page="tagPage"
            v-model:page-size="tagPageSize"
            :total="tagTotal"
            :page-sizes="[20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            @size-change="handleTagSizeChange"
            @current-change="handleTagCurrentChange"
          />
        </div>
      </el-tab-pane>
      <el-tab-pane label="百炼标签生成" name="generation"><TagGeneration /></el-tab-pane>
    </el-tabs>

    <el-dialog v-model="categoryDialogVisible" :title="categoryDialogType === 'add' ? '新增分类' : '编辑分类'" width="min(900px, 95vw)" :close-on-click-modal="!cardUploading" :close-on-press-escape="!cardUploading" :show-close="!cardUploading">
      <el-form ref="categoryFormRef" :model="categoryForm" :rules="categoryRules" label-width="90px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="categoryForm.name" placeholder="All Watch Faces" />
        </el-form-item>
        <el-form-item label="中文名称">
          <el-input v-model.trim="categoryForm.nameI18n.zh" maxlength="100" placeholder="未填写时显示默认名称" />
        </el-form-item>
        <el-form-item label="英文名称">
          <el-input v-model.trim="categoryForm.nameI18n.en" maxlength="100" placeholder="未填写时显示默认名称" />
        </el-form-item>
        <el-form-item label="Slug" prop="slug">
          <el-input v-model="categoryForm.slug" :disabled="categoryDialogType === 'edit'" placeholder="例如 landscape" />
        </el-form-item>
        <el-form-item label="排序" prop="sort">
          <el-input-number v-model="categoryForm.sort" :min="-2147483648" :max="2147483647" :precision="0" controls-position="right" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch :disabled="categoryForm.slug === 'whole'" v-model="categoryForm.isActive" :active-value="1" :inactive-value="0" active-text="展示" inactive-text="隐藏" />
        </el-form-item>
        <el-form-item label="Banner">
          <ImageUpload
            v-model="categoryForm.bannerId"
            :preview-url="bannerPreviewUrl"
            aspect-code="banner"
            :max-size-mb="2"
            @uploaded="handleBannerUploaded"
          />
        </el-form-item>
        <el-form-item label="Hero">
          <ImageUpload
            v-model="categoryForm.heroId"
            :preview-url="heroPreviewUrl"
            aspect-code="hero"
            :max-size-mb="2"
            @uploaded="handleHeroUploaded"
          />
        </el-form-item>
        <CategoryCardEditor v-model="categoryForm.cardStyle" :name="categoryForm.name" :name-i18n="categoryForm.nameI18n" :count="categoryPreviewCount" :light-image="categoryLightImage" :dark-image="categoryDarkImage" :fallback-url="heroPreviewUrl || bannerPreviewUrl" @uploading="cardUploading = $event" />
      </el-form>
      <template #footer>
        <el-button :disabled="cardUploading" @click="categoryDialogVisible = false">取消</el-button>
        <el-button type="primary" :disabled="cardUploading" @click="handleSubmitCategory">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="tagDialogVisible" :title="tagDialogType === 'add' ? '新增标签' : '编辑标签'" width="520px">
      <el-form ref="tagFormRef" :model="tagForm" :rules="tagRules" label-width="90px">
        <el-form-item label="名称" prop="name">
          <el-input v-model.trim="tagForm.name" maxlength="100" placeholder="AMOLED" />
        </el-form-item>
        <el-form-item label="中文名称">
          <el-input v-model.trim="tagForm.nameZh" maxlength="100" placeholder="选填，如：极简" />
        </el-form-item>
        <el-form-item label="Slug" prop="slug">
          <el-input v-model.trim="tagForm.slug" maxlength="100" :disabled="tagDialogType === 'edit'" placeholder="amoled" />
        </el-form-item>
        <el-form-item label="标签组" prop="tagGroup">
          <el-select v-model="tagForm.tagGroup" style="width: 100%">
            <el-option v-for="group in editableTagGroups" :key="group.value" :label="group.label" :value="group.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="tagForm.sort" :min="0" :max="999999" controls-position="right" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="tagForm.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="tagForm.description" type="textarea" :rows="3" maxlength="255" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="tagDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmitTag">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="mergeDialogVisible" title="合并标签" width="560px"
      :close-on-click-modal="false" :close-on-press-escape="!mergeSubmitting" :show-close="!mergeSubmitting">
      <el-form label-width="100px">
        <el-form-item label="来源标签">
          {{ mergeSource?.nameZh || mergeSource?.name }}（{{ mergeSource?.slug }}）
        </el-form-item>
        <el-form-item label="保留标签">
          <el-select v-model="mergeTargetId" filterable remote clearable :remote-method="searchMergeTargets"
            :loading="mergeTargetsLoading" :disabled="mergeSubmitting" placeholder="搜索同组已启用的标签" style="width: 100%">
            <el-option v-for="tag in mergeTargets" :key="tag.id" :value="tag.id"
              :label="`${tag.nameZh || tag.name} (${tag.slug})`" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert title="合并会迁移产品关联并自动去重，停用来源标签并保留历史记录；自动分类同步更新，人工分类保留。"
        type="warning" :closable="false" />
      <el-descriptions v-if="mergePreview" :column="1" border style="margin-top: 16px">
        <el-descriptions-item label="合并方向">{{ mergePreview.source.nameZh || mergePreview.source.name }} → {{ mergePreview.target.nameZh || mergePreview.target.name }}</el-descriptions-item>
        <el-descriptions-item label="受影响产品">{{ mergePreview.affectedProductCount }} 个</el-descriptions-item>
        <el-descriptions-item label="已有重复关联">{{ mergePreview.overlapProductCount }} 个产品，将自动去重</el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button :disabled="mergeSubmitting" @click="mergeDialogVisible = false">取消</el-button>
        <el-button :disabled="!mergeTargetId || mergeSubmitting" :loading="mergePreviewLoading" @click="handlePreviewMerge">预览影响</el-button>
        <el-button type="warning" :disabled="!mergePreview || mergePreviewLoading" :loading="mergeSubmitting" @click="handleConfirmMerge">确认合并</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import {
  createCategory,
  createProductTag,
  fetchCategoryPage,
  fetchProductTagPage,
  getCategory,
  previewProductTagMerge,
  mergeProductTags,
  moveCategoryOrder,
  updateCategory,
  updateCategoryStatus,
  updateProductTag,
  updateProductTagStatus,
} from '@/api/category'
import type { Category, CategoryCardStyle, ProductTag, ProductTagMergePreview } from '@/types/category'
import CategoryCardEditor from '@/components/category/CategoryCardEditor.vue'
import ImageUpload from '@/components/common/ImageUpload.vue'
import ImagePreview from '@/components/common/ImagePreview.vue'
import type { ImageVO } from '@/types/image'

import TagGeneration from '@/components/tags/TagGeneration.vue'

type TabName = 'public' | 'tags' | 'generation'


const visualTagGroups = [
  { value: 'display-type', label: '时间显示' },
  { value: 'layout', label: '布局' },
  { value: 'classic-retro', label: '经典复古' },
  { value: 'tech-mechanical', label: '科技机械' },
  { value: 'visual-style', label: '视觉风格' },
  { value: 'nature-themes', label: '自然' },
  { value: 'space-themes', label: '宇宙' },
  { value: 'art-illustration', label: '艺术插画' },
  { value: 'interests-themes', label: '兴趣主题' },
  { value: 'seasons', label: '四季' },
  { value: 'holidays', label: '节日' },
  { value: 'color', label: '颜色' },
]

const tagGroups = [
  ...visualTagGroups,
  { value: 'style', label: '风格' },
  { value: 'function', label: '功能' },
  { value: 'scene', label: '场景' },
  { value: 'seasonal', label: '节日' },
  { value: 'device', label: '设备' },
  { value: 'meta', label: '运营' },
]

const activeTab = ref<TabName>('public')
const allCategories = ref<Category[]>([])
const categoryLoading = ref(false)
const categorySortSaving = ref(false)
const categoryOrderReady = ref(false)
const draggedCategoryId = ref<number | null>(null)
const categoryDialogVisible = ref(false)
const categoryDialogType = ref<'add' | 'edit'>('add')
const categoryFormRef = ref<FormInstance>()
const categoryForm = ref({
  cardStyle: {} as CategoryCardStyle,
  id: 0,
  name: '',
  nameI18n: { zh: '', en: '' } as Record<string, string>,
  slug: '',
  bannerId: undefined as number | undefined,
  heroId: undefined as number | undefined,
  sort: 0,
  isActive: 1,
})
const cardUploading = ref(false)
const categoryPreviewCount = ref<number | null>(null)
const categoryLightImage = ref<ImageVO | null>(null)
const categoryDarkImage = ref<ImageVO | null>(null)
const bannerPreviewUrl = ref('')
const heroPreviewUrl = ref('')

const tags = ref<ProductTag[]>([])
const tagLoading = ref(false)
const tagPage = ref(1)
const tagPageSize = ref(50)
const tagTotal = ref(0)
const tagQuery = ref<{ keyword: string; tagGroup: string; status: number | undefined }>({
  keyword: '',
  tagGroup: '',
  status: undefined,
})
const tagDialogVisible = ref(false)
const tagDialogType = ref<'add' | 'edit'>('add')
const tagFormRef = ref<FormInstance>()
const originalTagGroup = ref('')
const editableTagGroups = computed(() => {
  if (tagDialogType.value === 'add') return tagGroups
  const isVisual = visualTagGroups.some(group => group.value === originalTagGroup.value)
  return isVisual ? visualTagGroups : tagGroups.filter(group => group.value === originalTagGroup.value)
})
const tagForm = ref({
  id: 0,
  name: '',
  slug: '',
  nameZh: '',
  tagGroup: 'layout',
  sort: 0,
  status: 1,
  description: '',
})

const publicCategories = computed(() => allCategories.value)

const categoryRules: FormRules = {
  name: [{ required: true, message: '请输入分类名称', trigger: 'blur' }],
  slug: [
    { required: true, message: '请输入分类标识', trigger: 'blur' },
    { pattern: /^[a-z0-9-]+$/, message: '只能包含小写字母、数字和连字符', trigger: 'blur' },
  ],
}

const tagRules: FormRules = {
  name: [{ required: true, message: '请输入标签名称', trigger: 'blur' }],
  slug: [
    { required: true, message: '请输入标签标识', trigger: 'blur' },
    { pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, message: '只能包含小写字母、数字和连字符', trigger: 'blur' },
  ],
  tagGroup: [{ required: true, message: '请选择标签组', trigger: 'change' }],
}

watch(() => categoryForm.value.bannerId, (value) => {
  if (value === undefined) bannerPreviewUrl.value = ''
})

watch(() => categoryForm.value.heroId, (value) => {
  if (value === undefined) heroPreviewUrl.value = ''
})

const getImageUrl = (img?: any): string => {
  if (!img) return ''
  return img.url || img.previewUrl || img.formats?.thumbnail?.url || ''
}

const fetchCategories = async () => {
  categoryLoading.value = true
  categoryOrderReady.value = false
  try {
    const res = await fetchCategoryPage({
      pageNum: 1,
      pageSize: 1000,
      orderBy: 'sort:desc,id:desc',
    })
    const rows = [...(res.data?.list || [])]
    const total = res.data?.total || 0
    for (let pageNum = 2; rows.length < total; pageNum++) {
      const page = await fetchCategoryPage({ pageNum, pageSize: 1000, orderBy: 'sort:desc,id:desc' })
      if (!page.data?.list?.length) throw new Error('分类列表不完整')
      rows.push(...page.data.list)
    }
    allCategories.value = rows
    categoryOrderReady.value = true
  } catch {
    ElMessage.error('获取分类列表失败')
  } finally {
    categoryLoading.value = false
  }
}

// Use the row's position only within the category table body; ignore headers and empty space.
const categoryDropIndex = (event: DragEvent) => {
  const row = (event.target as HTMLElement)?.closest('tbody > tr') as HTMLTableRowElement | null
  return row ? row.sectionRowIndex : -1
}

const startCategoryDrag = (event: DragEvent, id: number) => {
  if (categoryLoading.value || categorySortSaving.value || !categoryOrderReady.value) {
    event.preventDefault()
    return
  }
  draggedCategoryId.value = id
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(id))
  }
}

const handleCategoryDragOver = (event: DragEvent) => {
  if (draggedCategoryId.value === null || categoryDropIndex(event) < 0 || categorySortSaving.value) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
}

const handleCategoryDrop = (event: DragEvent) => {
  const from = allCategories.value.findIndex(row => row.id === draggedCategoryId.value)
  const to = categoryDropIndex(event)
  draggedCategoryId.value = null
  if (from < 0 || to < 0) return
  event.preventDefault()
  void moveCategory(from, to)
}

const moveCategory = async (from: number, to: number) => {
  const rows = allCategories.value
  if (categoryLoading.value || categorySortSaving.value || !categoryOrderReady.value ||
      from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) return
  const reordered = [...rows]
  const [moved] = reordered.splice(from, 1)
  reordered.splice(to, 0, moved)
  categorySortSaving.value = true
  allCategories.value = reordered
  try {
    const response = await moveCategoryOrder(moved.id, {
      previousId: reordered[to - 1]?.id ?? null,
      nextId: reordered[to + 1]?.id ?? null,
    })
    const result = response.data
    if (!result?.sorts?.length) throw new Error('缺少分类排序结果')
    const byId = new Map(reordered.map(row => [row.id, row]))
    for (const patch of result.sorts) {
      const row = byId.get(patch.id)
      if (row) byId.set(patch.id, { ...row, sort: patch.sort })
    }
    // A rebalance returns the authoritative order, including concurrent moves elsewhere.
    if (result.rebalanced) {
      if (result.sorts.length !== reordered.length || result.sorts.some(row => !byId.has(row.id))) {
        throw new Error('分类列表已变化')
      }
      allCategories.value = result.sorts.map(row => byId.get(row.id)!)
    } else {
      allCategories.value = reordered.map(row => byId.get(row.id)!)
    }
    ElMessage.success('分类排序已保存')
  } catch {
    allCategories.value = rows
    ElMessage.error('排序保存失败或顺序已变化，正在重新加载，请重试')
    // Also covers a response lost after commit; a failed read disables further moves.
    await fetchCategories()
  } finally {
    categorySortSaving.value = false
  }
}

const fetchTags = async () => {
  tagLoading.value = true
  try {
    const res = await fetchProductTagPage({
      pageNum: tagPage.value,
      pageSize: tagPageSize.value,
      orderBy: 'sort:desc',
      keyword: tagQuery.value.keyword || undefined,
      tagGroup: tagQuery.value.tagGroup || undefined,
      status: tagQuery.value.status,
    })
    tags.value = res.data?.list || []
    tagTotal.value = res.data?.total || 0
  } catch {
    ElMessage.error('获取标签列表失败')
  } finally {
    tagLoading.value = false
  }
}

const publicSeriesName = (category: Category) => {
  return category.nameI18n?.zh || category.name
}

const publicSeriesNote = (slug: string) => {
  return slug === 'whole' ? '全部公开表盘浏览入口，不参与应用分类分配。' : '独立细分类，仅展示直接关联的表盘。'
}

const tagGroupLabel = (group: string) => tagGroups.find((item) => item.value === group)?.label || group
const tagGroupType = (group: string) => {
  if (group === 'style') return 'success'
  if (group === 'function') return 'warning'
  if (group === 'scene') return 'primary'
  if (group === 'device') return 'info'
  if (group === 'seasonal') return 'danger'
  return ''
}

const handleAddCategory = () => {
  categoryDialogType.value = 'add'
  categoryLightImage.value = null
  categoryDarkImage.value = null
  categoryPreviewCount.value = null
  categoryForm.value = { cardStyle: {}, id: 0, name: '', nameI18n: { zh: '', en: '' }, slug: '', bannerId: undefined, heroId: undefined, sort: 0, isActive: 1 }
  bannerPreviewUrl.value = ''
  heroPreviewUrl.value = ''
  categoryDialogVisible.value = true
}

const handleEditCategory = async (row: Category) => {
  categoryDialogType.value = 'edit'
  categoryLoading.value = true
  try {
    const resp = await getCategory(row.id)
    const r = resp.data || row
    categoryForm.value = {
      cardStyle: structuredClone(r.cardStyle || {}),
      id: r.id,
      name: r.name,
      nameI18n: { zh: '', en: '', ...r.nameI18n },
      slug: r.slug,
      bannerId: (r.bannerId ?? r.banner?.id) ?? undefined,
      heroId: (r.heroId ?? r.hero?.id) ?? undefined,
      sort: r.sort ?? 0,
      isActive: r.isActive,
    }
    categoryLightImage.value = r.cardLightImage || null
    categoryDarkImage.value = r.cardDarkImage || null
    categoryPreviewCount.value = r.appCount ?? null
    bannerPreviewUrl.value = getImageUrl(r.banner)
    heroPreviewUrl.value = getImageUrl(r.hero)
    categoryDialogVisible.value = true
  } catch {
    ElMessage.error('获取分类详情失败')
  } finally {
    categoryLoading.value = false
  }
}

const handleBannerUploaded = (img: ImageVO) => {
  bannerPreviewUrl.value = (img as any)?.previewUrl || (img as any)?.formats?.thumbnail?.url || (img as any)?.url || ''
}

const handleHeroUploaded = (img: ImageVO) => {
  heroPreviewUrl.value = (img as any)?.previewUrl || (img as any)?.formats?.thumbnail?.url || (img as any)?.url || ''
}

const handleSubmitCategory = async () => {
  if (!categoryFormRef.value || cardUploading.value) return
  await categoryFormRef.value.validate(async (valid) => {
    if (!valid) return
    try {
      if (categoryDialogType.value === 'add') {
        const created = await createCategory({
          cardStyle: categoryForm.value.cardStyle,
          name: categoryForm.value.name,
          nameI18n: categoryForm.value.nameI18n,
          slug: categoryForm.value.slug,
          heroId: categoryForm.value.heroId,
          bannerId: categoryForm.value.bannerId,
        })
        if (created.data?.id) {
          await updateCategory(created.data.id, {
            sort: categoryForm.value.sort,
            isActive: categoryForm.value.isActive,
          })
        }
        ElMessage.success('新增成功')
      } else {
        await updateCategory(categoryForm.value.id, {
          cardStyle: categoryForm.value.cardStyle,
          name: categoryForm.value.name,
          nameI18n: categoryForm.value.nameI18n,
          slug: categoryForm.value.slug,
          heroId: categoryForm.value.heroId,
          bannerId: categoryForm.value.bannerId,
          sort: categoryForm.value.sort,
          isActive: categoryForm.value.isActive,
        })
        ElMessage.success('更新成功')
      }
      categoryDialogVisible.value = false
      fetchCategories()
    } catch {
      ElMessage.error(categoryDialogType.value === 'add' ? '新增失败' : '更新失败')
    }
  })
}

const handleCategoryStatusChange = async (row: Category, val: number) => {
  try {
    await updateCategoryStatus(row.id, val)
    ElMessage.success('状态更新成功')
    fetchCategories()
  } catch {
    ElMessage.error('状态更新失败')
    row.isActive = val === 1 ? 0 : 1
  }
}

const handleAddTag = () => {
  tagDialogType.value = 'add'
  tagForm.value = { id: 0, name: '', nameZh: '', slug: '', tagGroup: 'layout', sort: 0, status: 1, description: '' }
  tagDialogVisible.value = true
}

const handleEditTag = (row: ProductTag) => {
  originalTagGroup.value = row.tagGroup
  tagDialogType.value = 'edit'
  tagForm.value = {
    id: row.id,
    name: row.name,
    nameZh: row.nameZh || '',
    slug: row.slug,
    tagGroup: row.tagGroup,
    sort: row.sort ?? 0,
    status: row.status ?? 1,
    description: row.description || '',
  }
  tagDialogVisible.value = true
}

const handleSubmitTag = async () => {
  if (!tagFormRef.value) return
  await tagFormRef.value.validate(async (valid) => {
    if (!valid) return
    try {
      const payload = {
        name: tagForm.value.name,
        nameZh: tagForm.value.nameZh,
        slug: tagForm.value.slug,
        tagGroup: tagForm.value.tagGroup,
        sort: tagForm.value.sort,
        status: tagForm.value.status,
        description: tagForm.value.description,
      }
      if (tagDialogType.value === 'add') {
        await createProductTag(payload)
        ElMessage.success('标签已新增')
      } else {
        await updateProductTag(tagForm.value.id, payload)
        ElMessage.success('标签已更新')
      }
      tagDialogVisible.value = false
      fetchTags()
    } catch {
      ElMessage.error(tagDialogType.value === 'add' ? '新增标签失败' : '更新标签失败')
    }
  })
}

const mergeDialogVisible = ref(false)
const mergeSource = ref<ProductTag>()
const mergeTargetId = ref<number>()
const mergeTargets = ref<ProductTag[]>([])
const mergeTargetsLoading = ref(false)
const mergePreview = ref<ProductTagMergePreview>()
const mergePreviewLoading = ref(false)
const mergeSubmitting = ref(false)
let mergeSearchRequest = 0
let mergePreviewRequest = 0

watch(mergeTargetId, () => {
  mergePreviewRequest++
  mergePreview.value = undefined
  mergePreviewLoading.value = false
}, { flush: 'sync' })
watch(mergeDialogVisible, (visible) => {
  if (!visible) {
    mergeSearchRequest++
    mergePreviewRequest++
    mergePreview.value = undefined
  }
})

const searchMergeTargets = async (keyword: string) => {
  if (!mergeSource.value) return
  const request = ++mergeSearchRequest
  const source = mergeSource.value
  mergeTargetsLoading.value = true
  try {
    const res = await fetchProductTagPage({ pageNum: 1, pageSize: 50, keyword: keyword || undefined, tagGroup: source.tagGroup, status: 1 })
    if (request === mergeSearchRequest) {
      mergeTargets.value = (res.data?.list || []).filter(tag => tag.id !== source.id && tag.status === 1 && tag.tagGroup === source.tagGroup)
    }
  } catch {
    if (request === mergeSearchRequest) ElMessage.error('获取可合并标签失败')
  } finally {
    if (request === mergeSearchRequest) mergeTargetsLoading.value = false
  }
}

const handleMergeTag = (row: ProductTag) => {
  mergePreviewRequest++
  mergeSource.value = row
  mergeTargetId.value = undefined
  mergePreview.value = undefined
  mergeTargets.value = []
  mergePreviewLoading.value = false
  mergeDialogVisible.value = true
  void searchMergeTargets('')
}

const handlePreviewMerge = async () => {
  if (!mergeSource.value || !mergeTargetId.value || mergeSubmitting.value) return
  const request = ++mergePreviewRequest
  mergePreview.value = undefined
  mergePreviewLoading.value = true
  try {
    const res = await previewProductTagMerge(mergeSource.value.id, mergeTargetId.value)
    if (request === mergePreviewRequest) mergePreview.value = res.data
  } catch {
    if (request === mergePreviewRequest) ElMessage.error('获取合并预览失败，请重试')
  } finally {
    if (request === mergePreviewRequest) mergePreviewLoading.value = false
  }
}

const handleConfirmMerge = async () => {
  const preview = mergePreview.value
  if (!preview || mergeSubmitting.value || mergePreviewLoading.value) return
  mergeSubmitting.value = true
  try {
    await mergeProductTags(preview.source.id, { targetId: preview.target.id, confirmationToken: preview.confirmationToken })
    ElMessage.success('标签已合并，来源标签已停用')
    mergeDialogVisible.value = false
    await fetchTags()
  } catch {
    mergePreview.value = undefined
    ElMessage.error('合并失败，请重新预览后重试')
  } finally {
    mergeSubmitting.value = false
  }
}

const handleTagStatusChange = async (row: ProductTag, val: number) => {
  try {
    await updateProductTagStatus(row.id, val)
    ElMessage.success('标签状态已更新')
    fetchTags()
  } catch {
    ElMessage.error('标签状态更新失败')
    row.status = val === 1 ? 0 : 1
  }
}

const handleTagSizeChange = (val: number) => {
  tagPageSize.value = val
  tagPage.value = 1
  fetchTags()
}

const handleTagCurrentChange = (val: number) => {
  tagPage.value = val
  fetchTags()
}

onMounted(() => {
  fetchCategories()
  fetchTags()
})
</script>

<style scoped>
.sort-hint {
  color: #667085;
  font-size: 13px;
  margin: 0 0 12px;
}

.category-drag-handle {
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #667085;
  font-size: 24px;
  cursor: grab;
  padding: 2px 8px;
}

.category-drag-handle:active { cursor: grabbing; }
.category-drag-handle:focus-visible { outline: 2px solid var(--el-color-primary); }
.category-drag-handle:disabled { cursor: not-allowed; opacity: 0.4; }

.categories-container {
  padding: 20px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  margin-bottom: 18px;
}

.header h2 {
  margin: 0 0 6px;
}

.header p {
  margin: 0;
  color: #667085;
  font-size: 14px;
}

.header-actions {
  flex-shrink: 0;
}

.system-note {
  margin-bottom: 16px;
}

.category-tabs {
  background: #fff;
  border-radius: 8px;
  padding: 16px;
}

.name-cell {
  display: grid;
  gap: 4px;
}

.name-cell strong {
  color: #101828;
}

.name-cell span,
.row-note {
  color: #667085;
  font-size: 12px;
}

.tag-toolbar {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.pagination {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
