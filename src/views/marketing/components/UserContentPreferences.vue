<template>
  <section class="content-preferences" v-loading="loading">
    <div class="preference-heading"><h3>内容偏好</h3><span class="secondary">全部历史 · 每个维度前 5 名</span></div>
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon>
      <el-button link type="primary" @click="load">重试</el-button>
    </el-alert>
    <el-alert v-else-if="data && !data.emailAvailable" title="该用户暂无邮箱，无法统计内容偏好。" type="info" :closable="false" />
    <template v-else-if="data">
      <el-tabs v-model="activeBehavior">
        <el-tab-pane :label="`购买偏好（${data.purchaseCount} 条）`" name="purchases" />
        <el-tab-pane :label="`激活偏好（${data.activationCount} 条）`" name="activations" />
      </el-tabs>
      <div class="preference-grid">
        <div v-for="dimension in dimensions" :key="dimension.key" class="preference-card">
          <h4>{{ dimension.label }}</h4>
          <ol v-if="data[activeBehavior][dimension.key].length">
            <li v-for="item in data[activeBehavior][dimension.key]" :key="item.id">
              <span class="preference-name">{{ item.name }}<small v-if="dimension.key === 'authors'">作者 #{{ item.id }}</small></span>
              <strong>{{ item.count }} 次</strong>
            </li>
          </ol>
          <p v-else class="secondary">{{ (activeBehavior === 'purchases' ? data.purchaseCount : data.activationCount) ? '暂无可关联的' + dimension.label + '记录' : '暂无' + (activeBehavior === 'purchases' ? '购买' : '激活') + '记录' }}</p>
        </div>
      </div>
      <p class="secondary methodology">购买统计成功的单表盘购买，排除退款、赠送、免费、积分兑换及模拟订单；套餐不展开。激活统计非测试的成功激活，包含时间未知的历史记录。按当前邮箱关联，重复购买或激活按次数累计。</p>
      <p class="secondary methodology">分类、风格及作者取自当前商品资料；风格使用视觉风格、经典复古、科技机械、艺术插画及历史风格标签。一个表盘可能关联多个标签，各项次数不可相加。作者为当前商品所属账号。</p>
      <p class="secondary">统计于 {{ formatDateTime(data.generatedAt) }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { getUserContentPreferences, type UserContentPreferences, type ContentPreferenceGroups } from '@/api/user-profile'
import { formatDateTime } from '@/utils/date'
const props = defineProps<{ profileId: number }>()
const data = ref<UserContentPreferences | null>(null)
const loading = ref(false)
const error = ref('')
const activeBehavior = ref<'purchases' | 'activations'>('purchases')
const dimensions: { key: keyof ContentPreferenceGroups; label: string }[] = [
  { key: 'categories', label: '分类' }, { key: 'styles', label: '风格' }, { key: 'authors', label: '作者' }
]
let requestVersion = 0
async function load() {
  const version = ++requestVersion
  data.value = null
  error.value = ''
  loading.value = true
  try {
    const res = await getUserContentPreferences(props.profileId)
    if (version !== requestVersion) return
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '内容偏好加载失败')
    data.value = res.data
  } catch (cause) {
    if (version === requestVersion) error.value = cause instanceof Error ? cause.message : '内容偏好加载失败，请重试'
  } finally { if (version === requestVersion) loading.value = false }
}
watch(() => props.profileId, () => { activeBehavior.value = 'purchases'; void load() }, { immediate: true })
onBeforeUnmount(() => { requestVersion++ })
</script>

<style scoped>
.content-preferences { margin-top: 24px; min-height: 100px; }
.preference-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
h3 { font-size: 15px; } h4 { margin: 0 0 14px; font-size: 14px; }
.preference-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.preference-card { padding: 16px; background: var(--el-fill-color-light); border-radius: 8px; }
ol { margin: 0; padding: 0; list-style: none; }
li { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-top: 12px; font-size: 13px; }
.preference-name { overflow-wrap: anywhere; } strong { flex-shrink: 0; font-weight: 600; }
small { display: block; margin-top: 3px; color: var(--el-text-color-secondary); }
.secondary { color: var(--el-text-color-secondary); font-size: 12px; }
.methodology { line-height: 1.7; margin-bottom: 4px; }
@media (max-width: 640px) { .preference-grid { grid-template-columns: 1fr; } }
</style>
