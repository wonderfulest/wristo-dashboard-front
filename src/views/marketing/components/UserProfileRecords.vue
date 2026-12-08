<template>
  <section class="profile-records">
    <h3>购买与激活记录</h3>
    <el-alert v-if="!email?.trim()" title="该用户暂无邮箱，无法关联购买与激活记录。" type="info" :closable="false" />
    <template v-else>
      <p class="secondary">按当前邮箱 {{ email }} 关联记录。购买记录包含各状态及来源，与画像中的成功购买次数口径不同；激活记录排除测试数据。</p>
      <h4>购买记录</h4>
      <el-alert v-if="purchaseError" :title="purchaseError" type="error" :closable="false">
        <el-button link type="primary" @click="loadPurchases">重试</el-button>
      </el-alert>
      <el-table v-else v-loading="purchaseLoading" :data="purchases" empty-text="暂无购买记录" row-key="id">
        <el-table-column label="商品 / 订单" min-width="200">
          <template #default="{ row }">
            <strong>{{ row.orderProductName || row.bundle?.bundleName || row.product?.name || (row.appId ? `应用 ${row.appId}` : '暂无商品名称') }}</strong>
            <div class="secondary">{{ row.isBundle ? '套餐' : '单项权益' }} · #{{ row.id }}</div>
            <div class="secondary">{{ row.transactionId || '暂无订单号' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="金额 / 状态" min-width="130">
          <template #default="{ row }">{{ purchaseAmount(row.grandTotal, row.currencyCode) }}<div class="secondary">{{ row.statusDesc || `状态 ${row.status}` }}</div></template>
        </el-table-column>
        <el-table-column label="来源 / 支付方式" min-width="150">
          <template #default="{ row }">{{ row.origin || '暂无' }}<div class="secondary">{{ row.paymentMethod || '暂无' }}</div></template>
        </el-table-column>
        <el-table-column label="购买时间" min-width="185"><template #default="{ row }">{{ row.createdAt ? formatDateTime(row.createdAt) : '暂无' }}</template></el-table-column>
      </el-table>
      <el-pagination v-if="!purchaseError" :current-page="purchasePage" :page-size="10" :total="purchaseTotal" :disabled="purchaseLoading" layout="total, prev, pager, next" @current-change="changePurchasePage" />

      <h4>激活记录</h4>
      <p v-if="activation" class="secondary">累计 {{ activation.summary.activationCount }} 次 · {{ activation.summary.appCount }} 个应用 · {{ activation.summary.deviceCount }} 种设备型号 · 最近已知激活：{{ activationTime(activation.summary.lastActivatedAt) }}</p>
      <el-radio-group v-model="historical" aria-label="激活时间记录类型" @change="changeActivationMode">
        <el-radio-button :label="false">有时间记录</el-radio-button>
        <el-radio-button :label="true">历史记录 · 时间未知{{ activation ? `（${activation.summary.historicalCount}）` : '' }}</el-radio-button>
      </el-radio-group>
      <el-alert v-if="activationError" :title="activationError" type="error" :closable="false">
        <el-button link type="primary" @click="loadActivations">重试</el-button>
      </el-alert>
      <el-table v-else v-loading="activationLoading" :data="activation?.items || []" empty-text="当前类型暂无激活记录" row-key="trialId">
        <el-table-column label="应用" min-width="170"><template #default="{ row }"><strong>{{ row.appName || (row.appId ? `应用 ${row.appId}` : '未知应用') }}</strong><div class="secondary">激活记录 #{{ row.trialId }}</div></template></el-table-column>
        <el-table-column label="设备 / 来源" min-width="180"><template #default="{ row }">{{ row.deviceName || row.deviceKey || '未知设备' }}<div class="secondary">{{ activationSourceLabel(row.source) }} · {{ activationPlatformLabel(row.activationPlatform, row.miniProgram) }}</div></template></el-table-column>
        <el-table-column label="激活时间（UTC）" min-width="210"><template #default="{ row }">{{ activationTime(row.activatedAt) }}</template></el-table-column>
      </el-table>
      <el-pagination v-if="!activationError" :current-page="activationPage" :page-size="20" :total="activationTotal" :disabled="activationLoading" layout="total, prev, pager, next" @current-change="changeActivationPage" />
    </template>
  </section>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { getPurchaseRecordPageList } from '@/api/purchase'
import { getActivationDetail, type ActivationDetail } from '@/api/activationDetail'
import type { PurchaseRecordVO } from '@/types/purchase'
import { formatDateTime } from '@/utils/date'
import { purchaseAmount } from './userProfileDisplay.mjs'
import { activationTime, activationSourceLabel } from '@/components/dashboard/activationDetail.mjs'
import { activationPlatformLabel } from '@/components/dashboard/activationPlatforms.mjs'

const props = defineProps<{ email?: string }>()
const purchases = ref<PurchaseRecordVO[]>([])
const purchasePage = ref(1)
const purchaseTotal = ref(0)
const purchaseLoading = ref(false)
const purchaseError = ref('')
const activation = ref<ActivationDetail | null>(null)
const activationPage = ref(1)
const activationTotal = ref(0)
const activationLoading = ref(false)
const activationError = ref('')
const historical = ref(false)
let purchaseVersion = 0
let activationVersion = 0

async function loadPurchases() {
  const version = ++purchaseVersion
  purchases.value = []
  purchaseError.value = ''
  const email = props.email?.trim()
  purchaseLoading.value = !!email
  if (!email) return
  try {
    const res = await getPurchaseRecordPageList({ email, pageNum: purchasePage.value, pageSize: 10 })
    if (version !== purchaseVersion) return
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '购买记录加载失败')
    purchases.value = res.data.list
    purchaseTotal.value = res.data.total
  } catch (error) {
    if (version === purchaseVersion) purchaseError.value = error instanceof Error ? error.message : '购买记录加载失败，请重试'
  } finally { if (version === purchaseVersion) purchaseLoading.value = false }
}
async function loadActivations() {
  const version = ++activationVersion
  activation.value = null
  activationError.value = ''
  const email = props.email?.trim()
  activationLoading.value = !!email
  if (!email) return
  try {
    const res = await getActivationDetail({ email, page: activationPage.value, pageSize: 20, historical: historical.value })
    if (version !== activationVersion) return
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '激活记录加载失败')
    activation.value = res.data
    activationTotal.value = res.data.total
  } catch (error) {
    if (version === activationVersion) activationError.value = error instanceof Error ? error.message : '激活记录加载失败，请重试'
  } finally { if (version === activationVersion) activationLoading.value = false }
}
function changePurchasePage(page: number) { purchasePage.value = page; void loadPurchases() }
function changeActivationPage(page: number) { activationPage.value = page; void loadActivations() }
function changeActivationMode() { activationPage.value = 1; void loadActivations() }
watch(() => props.email, () => {
  purchaseTotal.value = 0
  activationTotal.value = 0
  purchasePage.value = 1
  activationPage.value = 1
  historical.value = false
  void loadPurchases()
  void loadActivations()
}, { immediate: true })
onBeforeUnmount(() => { purchaseVersion++; activationVersion++ })
</script>

<style scoped>
.profile-records { margin-top: 24px; }
h3 { font-size: 15px; } h4 { margin: 24px 0 12px; }
.secondary { color: var(--el-text-color-secondary); font-size: 13px; overflow-wrap: anywhere; }
.el-pagination { margin-top: 12px; flex-wrap: wrap; }
.el-radio-group { margin-bottom: 12px; }
</style>
