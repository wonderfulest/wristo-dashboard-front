<template>
    <el-button :loading="cacheLoading" @click="openCache">缓存管理</el-button>
    <el-dialog v-model="cacheVisible" title="缓存管理" width="min(790px, 96vw)" top="5vh" :close-on-click-modal="false">
      <div class="cache-tools home-cache">
        <div>
          <strong>首页列表</strong>
          <div>iOS 和小程序的所有机型，下次访问时自动重建。</div>
        </div>
        <el-button :loading="clearing" @click="emit('clearHome')">清空首页列表缓存</el-button>
      </div>
      <div class="cache-tools">
        <el-text type="info">命中率按当前 API 实例启动以来的命中和未命中次数计算，推荐统计按表盘计数。</el-text>
        <el-button size="small" :loading="cacheLoading" @click="refreshMetrics">刷新统计</el-button>
      </div>
      <el-table v-if="cacheSettings" :data="cacheRows" max-height="45vh" size="small">
        <TableActionColumn>
          <template #default="{ row }">
            <el-button link type="primary" :disabled="cacheLoading" @click="clearSelected(row.key)">清除</el-button>
          </template>
        </TableActionColumn>
        <el-table-column prop="label" label="缓存项目" min-width="144" />
        <el-table-column label="启用" width="66">
          <template #default="{ row }">
            <el-switch :model-value="cacheSettings.seconds[row.key as CacheGroup] > 0" :disabled="cacheLoading"
              :aria-label="row.label + '开关'" @change="toggleCache(row.key, Boolean($event))" />
          </template>
        </el-table-column>
        <el-table-column label="有效期（秒）" width="154">
          <template #default="{ row }">
            <el-input-number v-model="cacheSettings.seconds[row.key as CacheGroup]" :min="0" :max="86400"
              :disabled="cacheLoading" :precision="0" size="small" :aria-label="row.label" />
          </template>
        </el-table-column>
        <el-table-column prop="rate" label="命中率" width="88" align="right" />
        <el-table-column prop="counts" label="命中 / 查询" min-width="128" align="right" />
      </el-table>
      <p><el-text type="info">填 0 关闭，最长 86400 秒。保存后通常在 5 秒内生效。清除立即生效，保留累计统计。</el-text></p>
      <div class="cache-tools">
        <el-input v-model.trim="cacheAppId" placeholder="输入表盘 appId" maxlength="18" clearable style="max-width: 200px" />
        <el-button :disabled="cacheLoading || !/^[1-9]\d*$/.test(cacheAppId)" @click="clearSelected()">清除该表盘缓存</el-button>
        <el-text type="info">仅清除详情、图片和该表盘的兼容设备列表</el-text>
      </div>
      <template #footer>
        <el-button @click="cacheVisible = false">取消</el-button>
        <el-button type="primary" :loading="cacheLoading" @click="submitCache">保存</el-button>
      </template>
    </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { getCatalogCache, saveCatalogCache, getCacheMetrics, clearCacheGroup, clearProductCache, type CacheGroup, type CacheMetrics, type CatalogCacheSettings } from '@/api/config'

defineProps<{ clearing: boolean }>()
const emit = defineEmits<{ clearHome: [] }>()

const cacheLabels: Record<CacheGroup, string> = {
  detail: '表盘详情', images: '表盘图片', devices: 'Garmin 设备', compatibility: '设备兼容关系',
  downloads: '推荐下载量（7/30 天）', ratings: '推荐评分',
  latest: '最新表盘', popular: '热门表盘', likes: '最多点赞',
  category: '分类表盘列表', categories: '普通分类', recommendations: '设备推荐分类',
}
const cacheSettings = ref<CatalogCacheSettings>()
const cacheVisible = ref(false)
const cacheLoading = ref(false)

const cacheAppId = ref('')
const metrics = ref<CacheMetrics>({})
const previousSeconds: Partial<Record<CacheGroup, number>> = {}
const cacheRows = computed(() => (Object.keys(cacheLabels) as CacheGroup[]).map(key => {
  const hits = Number(metrics.value[key]?.hits ?? 0)
  const total = hits + Number(metrics.value[key]?.misses ?? 0)
  return { key, label: cacheLabels[key], rate: total ? (100 * hits / total).toFixed(1) + '%' : '—',
    counts: total ? hits.toLocaleString() + ' / ' + total.toLocaleString() : '—' }
}))

function toggleCache(key: CacheGroup, enabled: boolean) {
  const seconds = cacheSettings.value?.seconds
  if (!seconds) return
  if (seconds[key] > 0) previousSeconds[key] = seconds[key]
  seconds[key] = enabled ? previousSeconds[key] || 300 : 0
}

async function refreshMetrics() {
  try {
    metrics.value = (await getCacheMetrics()).data ?? {}
  } catch {
    metrics.value = {}
    ElMessage.warning('暂时无法读取命中率')
  }
}

async function clearSelected(key?: CacheGroup) {
  cacheLoading.value = true
  try {
    if (key) await clearCacheGroup(key)
    else await clearProductCache(cacheAppId.value)
    ElMessage.success(key ? cacheLabels[key] + '缓存已清除' : '表盘缓存已清除')
  } catch {
    ElMessage.error(key ? '缓存清除失败' : '清除失败，请核对 appId 或稍后重试')
  } finally {
    cacheLoading.value = false
  }
}

async function openCache() {
  cacheLoading.value = true
  try {
    const settings = (await getCatalogCache()).data
    if (!settings) throw new Error('Missing cache settings')
    cacheSettings.value = settings
    cacheAppId.value = ''
    await refreshMetrics()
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
  } catch {
    ElMessage.error('保存失败，请重新打开配置并核对版本')
  } finally {
    cacheLoading.value = false
  }
}

</script>

<style scoped>
.cache-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 12px; }
.home-cache {
  justify-content: space-between;
  background: var(--el-fill-color-light);
  border-radius: 8px;
  padding: 12px 16px;
  line-height: 1.7;
}
</style>
