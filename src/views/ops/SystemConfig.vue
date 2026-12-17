<template>
  <div class="config-page">
    <div class="header">
      <ListSearchPanel>
        <div class="list-search-field">
          <span class="list-search-label">分类</span>
          <el-select aria-label="分类" v-model="query.category" placeholder="分类" clearable style="width: 180px" @change="fetchList">
            <el-option v-for="c in categoryOptions" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
        </div>
        <div class="list-search-field list-search-field--wide">
          <span class="list-search-label">Key过滤 (本地)</span>
          <el-input aria-label="Key过滤 (本地)" v-model="query.keyword" placeholder="按Key过滤 (本地)" clearable style="width: 220px" />
        </div>
        <template #query>
          <el-button @click="resetFilters">重置</el-button>
        </template>
        <template #actions>
          <el-button type="primary" :loading="loading" @click="fetchList">刷新</el-button>
          <el-button :loading="cacheLoading" @click="openCache">首页与分类缓存</el-button>
          <el-button type="success" @click="openCreate">新增配置</el-button>
        </template>
      </ListSearchPanel>
    </div>


    <el-dialog v-model="cacheVisible" title="首页与分类缓存" width="min(460px, 94vw)" :close-on-click-modal="false">
      <el-form v-if="cacheSettings" label-width="120px" :disabled="cacheLoading">
        <el-form-item v-for="(label, key) in cacheLabels" :key="key" :label="label">
          <el-input-number v-model="cacheSettings.seconds[key]" :min="0" :max="86400" :precision="0" :aria-label="label" />
          &nbsp;秒
        </el-form-item>
      </el-form>
      <el-text type="info">填 0 关闭该项缓存，最长 86400 秒。榜单和分类表盘仅缓存前 3 页。保存后通常在 5 秒内生效。</el-text>
      <template #footer>
        <el-button @click="cacheVisible = false">取消</el-button>
        <el-button type="primary" :loading="cacheLoading" @click="submitCache">保存</el-button>
      </template>
    </el-dialog>

    <el-table :data="filteredList" v-loading="loading" style="width:100%">
      <TableActionColumn>
        <template #default="{ row }">
          <el-button v-if="row.configKey === 'catalog.cache.seconds'" size="small" type="primary" link @click="openCache">编辑</el-button>
          <el-button v-else size="small" type="primary" link @click="openEdit(row)">编辑</el-button>
          <el-button size="small" link @click="openHistory(row)">历史</el-button>
          <el-button
            size="small"
            v-if="row.configKey !== 'catalog.cache.seconds'"
            :type="row.isActive ? 'success' : 'danger'"
            link
            :loading="activatingKey === row.configKey"
            @click="toggleActive(row)"
          >
            {{ row.isActive ? '禁用' : '激活' }}
          </el-button>
        </template>
      </TableActionColumn>

      <el-table-column prop="category" label="分类" width="120">
        <template #default="{ row }">
          <el-tag>{{ catLabel(row.category) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="configKey" label="Key" min-width="220" />
      <el-table-column label="Value" min-width="320">
        <template #default="{ row }">
          <div class="value-cell">
            <el-tooltip placement="top" :content="row.configValue">
              <span class="mono">{{ truncate(row.configValue, 80) }}</span>
            </el-tooltip>
            <el-button type="primary" link @click="copy(row.configValue)">复制</el-button>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="description" label="描述" min-width="220" />
      <el-table-column prop="updatedBy" label="更新人" width="120" />
      <el-table-column prop="updatedAt" label="更新时间" width="180">
        <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="editVisible" :title="isCreate ? '新增配置' : '编辑配置'" width="640px">
      <el-form :model="editForm" label-width="110px">
        <el-form-item label="分类">
          <el-select v-model="editForm.category" style="width: 240px">
            <el-option v-for="c in categoryOptions" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="Key">
          <el-input v-model="editForm.configKey" :disabled="!isCreate" />
        </el-form-item>
        <el-form-item label="Value">
          <el-input v-model="editForm.config_value" type="textarea" :rows="8" placeholder="文本或JSON字符串" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="editForm.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="historyVisible" title="修改历史" size="50%">
      <el-table :data="histories" v-loading="historyLoading">
        <el-table-column prop="version" label="版本" width="90" />
        <el-table-column prop="updatedBy" label="操作人" width="140" />
        <el-table-column prop="createdAt" label="时间" width="180">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="改动" min-width="360">
          <template #default="{ row }">
            <div class="diff">
              <div class="diff-item"><span class="k">旧值</span><pre class="mono">{{ row.oldValue }}</pre></div>
              <div class="diff-item"><span class="k">新值</span><pre class="mono">{{ row.newValue }}</pre></div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="220" />
      </el-table>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { listConfigs, upsertConfig, getConfigHistory, activateConfig } from '@/api/config'
import type { GlobalConfig, GlobalConfigHistory, GlobalConfigCategoryCode } from '@/types/ops'
import { formatDateTime } from '@/utils/date'

import { getCatalogCache, saveCatalogCache, type CatalogCacheSettings } from '@/api/config'

const cacheLabels = {
  latest: '最新表盘', popular: '热门表盘', likes: '最多点赞',
  category: '分类表盘列表', categories: '普通分类', recommendations: '设备推荐分类',
}
const cacheSettings = ref<CatalogCacheSettings>()
const cacheVisible = ref(false)
const cacheLoading = ref(false)

async function openCache() {
  cacheLoading.value = true
  try {
    cacheSettings.value = (await getCatalogCache()).data
    cacheVisible.value = true
  } catch {
    ElMessage.error('读取缓存配置失败')
  } finally {
    cacheLoading.value = false
  }
}

async function submitCache() {
  const settings = cacheSettings.value
  if (!settings || Object.values(settings.seconds).some(v => !Number.isInteger(v) || v < 0 || v > 86400)) {
    ElMessage.warning('请填写 0 至 86400 之间的整数')
    return
  }
  cacheLoading.value = true
  try {
    await saveCatalogCache(settings)
    cacheVisible.value = false
    ElMessage.success('缓存配置已保存')
    await fetchList()
  } catch {
    ElMessage.error('保存失败，请重新打开配置并核对版本')
  } finally {
    cacheLoading.value = false
  }
}

const categoryOptions = [
  { label: '审计', value: 'audit' },
  { label: '前端', value: 'frontend' },
  { label: '业务', value: 'business' },
  { label: '系统', value: 'system' },
  { label: '第三方', value: 'thirdparty' },
] as { label: string; value: GlobalConfigCategoryCode }[]

const catLabel = (c?: string) => categoryOptions.find(i => i.value === c)?.label || c || '-'

const query = ref<{ category?: GlobalConfigCategoryCode | ''; keyword: string }>({ category: '', keyword: '' })
const loading = ref(false)
const list = ref<GlobalConfig[]>([])

const activatingKey = ref<string | null>(null)

const filteredList = computed(() => {
  const kw = query.value.keyword?.trim().toLowerCase()
  return list.value.filter(it => !(it.category === 'audit' && it.configKey === 'review_time')
    && (!kw || it.configKey.toLowerCase().includes(kw)))
})

const fetchList = async () => {
  loading.value = true
  try {
    const res = await listConfigs(query.value.category || undefined)
    list.value = res.data || []
  } catch (e) {
    ElMessage.error('获取配置失败')
  } finally {
    loading.value = false
  }
}

const resetFilters = () => {
  query.value = { category: '', keyword: '' }
  fetchList()
}

const toggleActive = async (row: GlobalConfig) => {
  if (!row?.configKey) return
  const target = !row.isActive
  activatingKey.value = row.configKey
  try {
    await activateConfig(row.configKey, target)
    row.isActive = target
    ElMessage.success(target ? '已激活' : '已禁用')
  } catch (e) {
    // 错误提示由拦截器统一处理
  } finally {
    activatingKey.value = null
  }
}

// edit
const editVisible = ref(false)
const saving = ref(false)
const isCreate = ref(false)
const editForm = ref<{ category?: GlobalConfigCategoryCode; configKey: string; config_value: string; description: string | null }>({
  category: undefined,
  configKey: '',
  config_value: '',
  description: null,
})

const openCreate = () => {
  isCreate.value = true
  editForm.value = { category: query.value.category || undefined, configKey: '', config_value: '', description: null }
  editVisible.value = true
}

const openEdit = (row: GlobalConfig) => {
  isCreate.value = false
  editForm.value = {
    category: row.category,
    configKey: row.configKey,
    config_value: row.configValue,
    description: row.description ?? null,
  }
  editVisible.value = true
}

const submitEdit = async () => {
  if (!editForm.value.configKey) { ElMessage.warning('请填写 Key'); return }
  if (!editForm.value.category) { ElMessage.warning('请选择分类'); return }
  if (editForm.value.category === 'audit' && editForm.value.configKey.trim() === 'review_time') {
    ElMessage.warning('请在后台首页顶部设置应用上线审核时间')
    return
  }
  saving.value = true
  try {
    const res = await upsertConfig(editForm.value.configKey, {
      category: editForm.value.category,
      config_value: editForm.value.config_value,
      description: editForm.value.description,
    })
    ElMessage.success('保存成功')
    editVisible.value = false
    // 更新列表中的项
    const idx = list.value.findIndex(i => i.configKey === res.data?.configKey && i.category === res.data?.category)
    if (idx >= 0 && res.data) list.value[idx] = res.data
    else if (res.data) list.value.unshift(res.data)
    // 如果是新增并且当前筛选了分类，且新增的分类与筛选不同，则可选：刷新列表
    // 这里简单处理：若当前有筛选，与新增分类不一致，不自动刷新
  } catch (e) {
    // 拦截器已提示
  } finally {
    saving.value = false
  }
}

// history
const historyVisible = ref(false)
const historyLoading = ref(false)
const histories = ref<GlobalConfigHistory[]>([])

const openHistory = async (row: GlobalConfig) => {
  historyVisible.value = true
  historyLoading.value = true
  try {
    const res = await getConfigHistory(row.configKey, row.category)
    histories.value = res.data || []
  } catch (e) {
    histories.value = []
  } finally {
    historyLoading.value = false
  }
}

const truncate = (s: string, n = 120) => (s?.length > n ? s.slice(0, n) + '…' : s)
const copy = async (s: string) => {
  try { await navigator.clipboard.writeText(s); ElMessage.success('已复制') } catch { ElMessage.error('复制失败') }
}

onMounted(fetchList)
</script>

<style scoped>
.config-page { padding: 16px; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.filters { display: flex; gap: 12px; align-items: center; }
.value-cell { display: flex; gap: 8px; align-items: center; }
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; white-space: nowrap; }
.diff { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.diff-item { border: 1px solid var(--el-border-color); border-radius: 6px; padding: 8px; }
.diff-item .k { font-weight: 600; color: var(--el-color-primary); margin-right: 8px; }
</style>
