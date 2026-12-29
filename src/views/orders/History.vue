<template>
  <div class="account-page">
    <OrderTabs />
    <ListSearchPanel tag="form" @submit.prevent="fetchPurchaseRecords(1)">
      <div class="history-grid">
        <label>应用名称 / ID<AppSearchSelect v-model="filters.appId" width="100%" /></label>
        <label>用户邮箱<el-input v-model="filters.email" clearable placeholder="输入邮箱" /></label>
        <label>订单号<el-input v-model="filters.orderNo" clearable placeholder="平台订单号或第三方交易号" /></label>
        <label>购买时间
          <el-date-picker v-model="filters.dates" type="daterange" value-format="YYYY-MM-DD"
            start-placeholder="开始日期" end-placeholder="结束日期" :shortcuts="shortcuts" />
        </label>
        <label v-for="field in fields" :key="field.key">{{ field.label }}
          <el-select v-model="filters[field.key]" placeholder="全部">
            <el-option v-for="[value, name] in field.options" :key="value" :value="value" :label="name" />
          </el-select>
        </label>
        <template v-if="advanced">
          <label>订单来源
            <el-select v-model="filters.origin" clearable filterable allow-create default-first-option placeholder="选择或输入来源">
              <el-option v-for="o in purchaseOrigins" :key="o.value" :value="o.value" :label="o.label" />
            </el-select>
          </label>
          <label>购买国家 / 地区<el-input v-model="filters.countryCode" maxlength="3" placeholder="国家代码，如 CN、US" clearable /></label>
          <label>广告来源
            <el-select v-model="filters.adSource" clearable placeholder="全部">
              <el-option label="Apple Ads" value="ads" />
              <el-option label="Apple 未归因" value="organic" />
              <el-option label="Apple 归因未知" value="unknown" />
            </el-select>
          </label>
          <label>是否零元
            <el-select v-model="filters.zeroAmount" clearable placeholder="全部">
              <el-option label="零元" value="true" /><el-option label="非零元" value="false" />
            </el-select>
          </label>
          <label>最低实付（原币）<el-input v-model="filters.minAmount" type="number" min="0" step="0.001" placeholder="不限" /></label>
          <label>最高实付（原币）<el-input v-model="filters.maxAmount" type="number" :min="filters.minAmount || 0" step="0.001" placeholder="不限" /></label>
        </template>
      </div>
      <template #query>
        <button type="button" class="filter-btn" :aria-expanded="advanced" @click="advanced = !advanced">
          {{ advanced ? '收起筛选' : '更多筛选' }}{{ advancedCount ? ' (' + advancedCount + ')' : '' }}
        </button>
        <button type="button" class="filter-btn" @click="resetFilters">重置</button>
        <button type="submit" class="filter-btn primary">查询</button>
      </template>
    </ListSearchPanel>
    <nav class="presets" aria-label="快捷筛选">
      <button v-for="preset in presets" :key="preset[0]" class="filter-btn"
        :aria-pressed="filters.environment === preset[1] && filters.orderType === preset[2] && filters.status === preset[3]"
        @click="applyPreset(preset)">{{ preset[0] }}</button>
    </nav>

    <!-- Loading state -->
    <div v-if="loading" class="loading-container">
      <p>Loading purchase records...</p>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="error-message">
      <p>Failed to load purchase records: {{ error }}</p>
      <el-button @click="fetchPurchaseRecords()" class="retry-btn">Retry</el-button>
    </div>

    <!-- Purchase Records Table -->
    <div v-else class="table-container">
      <ResponsiveTableShell mobile-mode="cards">
        <template #table>
          <el-table :data="purchaseRecords" style="width: 100%">
        <TableActionColumn>
          <template #default="{ row }">
            <el-button size="small" @click="openDetail(row)">Details</el-button>
          </template>
        </TableActionColumn>

            <el-table-column prop="createdAt" label="Timestamp" width="160">
              <template #default="{ row }">
                {{ formatTimestamp(row.createdAt) }}
              </template>
            </el-table-column>
        <el-table-column prop="email" label="User Email" min-width="180" />
        <el-table-column label="Product" min-width="320">
          <template #default="{ row }">
            <AppProductInfo
              v-if="row.product"
              :product="row.product"
              :thumb-size="56"
            />
            <span v-else class="product-name">{{ formatProduct(row) }}</span>
            <div class="order-tags">
              <el-tag v-if="row.origin === 'app_store_test'" type="warning" size="small">测试</el-tag>
              <el-tag v-if="row.subscriptionOrder" class="subscription" size="small">会员订阅</el-tag>
              <el-tag v-if="row.isBundle" size="small">合集</el-tag>
              <el-tag v-if="row.paymentMethod === 'gift'" type="success" size="small">赠送</el-tag>
              <el-tag v-if="row.status === 3" type="danger" size="small">已退款</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Bundle" width="120" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="recordBundles(row).length">
              {{ formatBundleNames(row) }}
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="购买国家 / 地区" min-width="150" align="center">
          <template #default="{ row }">
            {{ formatCountry(row.countryCode) }}
          </template>
        </el-table-column>
        <el-table-column label="Device" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            {{ formatDevice(row) }}
          </template>
        </el-table-column>
        <el-table-column label="Status" width="140" align="center">
          <template #default="{ row }">
            <span :class="['status-badge', getStatusClass(row.status)]">
              {{ row.statusDesc }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="Payment Type" width="140" align="center">
          <template #default="{ row }">
            <span class="pay-tag" :style="paymentTagStyle(row.paymentMethod)">
              {{ paymentLabel(row.paymentMethod) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="购买订单来源" width="140" align="center">
          <template #default="{ row }">
            <span v-if="row.origin" class="origin-badge" :style="originBadgeStyle(row.origin)">{{ row.origin }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="广告来源" min-width="192" align="center">
          <template #default="{ row }">{{ adSource(row) }}</template>
        </el-table-column>
        <el-table-column label="实付金额" width="144" align="right">
          <template #default="{ row }">{{ paidAmount(row) }}</template>
        </el-table-column>
        <el-table-column label="Tax" width="120" align="right">
          <template #default="{ row }">
            {{ taxAmount(row) }}
          </template>
        </el-table-column>
        <el-table-column label="Wristo Share" width="140" align="right">
          <template #default="{ row }">
            {{ shareAmount(row) }}
          </template>
        </el-table-column>
        <el-table-column label="Merchant Name" min-width="140">
          <template #default="{ row }">
            {{ row.user?.username }}
          </template>
        </el-table-column>
          </el-table>
        </template>
        <template #mobile>
          <MobileRecordList :items="purchaseRecords" :row-key="(row) => row.id ?? row.transactionId" empty-text="No purchase records">
            <template #default="{ item: row }">
              <div class="order-mobile-card">
                <div class="order-mobile-title">
                  <div class="order-mobile-email">{{ row.email }}</div>
                  <span :class="['status-badge', getStatusClass(row.status)]">{{ row.statusDesc }}</span>
                </div>
                <div class="order-mobile-product">
                  <AppProductInfo
                    v-if="row.product"
                    :product="row.product"
                    :thumb-size="48"
                  />
                  <span v-else class="product-name">{{ formatProduct(row) }}</span>
            <div class="order-tags">
              <el-tag v-if="row.origin === 'app_store_test'" type="warning" size="small">测试</el-tag>
              <el-tag v-if="row.subscriptionOrder" class="subscription" size="small">会员订阅</el-tag>
              <el-tag v-if="row.isBundle" size="small">合集</el-tag>
              <el-tag v-if="row.paymentMethod === 'gift'" type="success" size="small">赠送</el-tag>
              <el-tag v-if="row.status === 3" type="danger" size="small">已退款</el-tag>
            </div>
                </div>
                <div class="mobile-field-grid">
                  <div class="mobile-field">
                    <div class="mobile-field-label">Timestamp</div>
                    <div class="mobile-field-value">{{ formatTimestamp(row.createdAt) }}</div>
                  </div>
                  <div class="mobile-field">
                    <div class="mobile-field-label">Payment</div>
                    <div class="mobile-field-value">
                      <span class="pay-tag" :style="paymentTagStyle(row.paymentMethod)">{{ paymentLabel(row.paymentMethod) }}</span>
                    </div>
                  </div>
                  <div class="mobile-field">
                    <div class="mobile-field-label">实付金额</div>
                    <div class="mobile-field-value">{{ paidAmount(row) }}</div>
                  </div>
                  <div class="mobile-field">
                    <div class="mobile-field-label">广告来源</div>
                    <div class="mobile-field-value">{{ adSource(row) }}</div>
                  </div>
                  <div class="mobile-field">
                    <div class="mobile-field-label">Device</div>
                    <div class="mobile-field-value">{{ formatDevice(row) }}</div>
                  </div>
                  <div class="mobile-field">
                    <div class="mobile-field-label">购买国家 / 地区</div>
                    <div class="mobile-field-value">{{ formatCountry(row.countryCode) }}</div>
                  </div>
                  <div class="mobile-field">
                    <div class="mobile-field-label">Bundle</div>
                    <div class="mobile-field-value">{{ recordBundles(row).length ? formatBundleNames(row) : '-' }}</div>
                  </div>
                  <div class="mobile-field">
                    <div class="mobile-field-label">Origin</div>
                    <div class="mobile-field-value">{{ row.origin || '-' }}</div>
                  </div>
                </div>
              </div>
            </template>
            <template #actions="{ item: row }">
              <el-button size="small" type="primary" @click="openDetail(row)">Details</el-button>
            </template>
          </MobileRecordList>
        </template>
      </ResponsiveTableShell>

      <!-- Details Dialog -->
      <el-dialog v-model="detailVisible" title="Order Details" width="720px">
        <template v-if="selectedRecord">
          <el-descriptions :column="2" size="small" border>
            <el-descriptions-item label="Order ID">{{ selectedRecord.id }}</el-descriptions-item>
            <el-descriptions-item label="Timestamp">{{ formatTimestamp(selectedRecord.createdAt) }}</el-descriptions-item>
            <el-descriptions-item label="Email">{{ selectedRecord.email }}</el-descriptions-item>
            <el-descriptions-item label="User">{{ selectedRecord.user?.username }} (ID: {{ selectedRecord.userId }})</el-descriptions-item>
            <el-descriptions-item label="App ID">{{ selectedRecord.appId }}</el-descriptions-item>
            <el-descriptions-item label="Bundle ID">{{ selectedRecord.bundleId || '—' }}</el-descriptions-item>
            <el-descriptions-item label="Is Bundle">{{ selectedRecord.isBundle ? 'Yes' : 'No' }}</el-descriptions-item>
            <el-descriptions-item label="Product">{{ formatProduct(selectedRecord) }}</el-descriptions-item>
            <el-descriptions-item label="Payment">
              <el-tag size="small">{{ paymentLabel(selectedRecord.paymentMethod) }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="Status">
              <el-tag :type="getStatusClass(selectedRecord.status) === 'success' ? 'success' : 'danger'" size="small">
                {{ selectedRecord.statusDesc }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="Subtotal">{{ orderAmount(selectedRecord, selectedRecord.subtotal) }}</el-descriptions-item>
            <el-descriptions-item label="Tax">{{ taxAmount(selectedRecord) }}</el-descriptions-item>
            <el-descriptions-item label="Fee">{{ orderAmount(selectedRecord, selectedRecord.fee) }}</el-descriptions-item>
            <el-descriptions-item label="Discount">{{ orderAmount(selectedRecord, selectedRecord.discount) }}</el-descriptions-item>
            <el-descriptions-item label="实付金额">{{ paidAmount(selectedRecord) }}</el-descriptions-item>
            <el-descriptions-item label="Earnings (Wristo)">{{ shareAmount(selectedRecord) }}</el-descriptions-item>
            <el-descriptions-item label="Credit Used">{{ orderAmount(selectedRecord, selectedRecord.credit) }}</el-descriptions-item>
            <el-descriptions-item label="Currency">{{ selectedRecord.currencyCode }}</el-descriptions-item>
            <el-descriptions-item label="购买国家 / 地区">{{ formatCountry(selectedRecord.countryCode) }}</el-descriptions-item>
            <el-descriptions-item label="Device">{{ formatDevice(selectedRecord) }}</el-descriptions-item>
            <el-descriptions-item label="广告来源">{{ adSource(selectedRecord) }}</el-descriptions-item>
            <el-descriptions-item v-if="selectedRecord.appleAdsGroupId" label="广告组 ID">{{ selectedRecord.appleAdsGroupId }}</el-descriptions-item>
            <el-descriptions-item v-if="selectedRecord.appleAdsKeywordId" label="关键词 ID">{{ selectedRecord.appleAdsKeywordId }}</el-descriptions-item>
            <el-descriptions-item label="Origin">{{ selectedRecord.origin }}</el-descriptions-item>
            <el-descriptions-item label="Transaction ID">{{ selectedRecord.transactionId }}</el-descriptions-item>
            <el-descriptions-item label="Customer ID">{{ selectedRecord.customerId }}</el-descriptions-item>
            <el-descriptions-item label="Address ID">{{ selectedRecord.addressId }}</el-descriptions-item>
            <el-descriptions-item label="In Payout">{{ formatInPayout(selectedRecord) }}</el-descriptions-item>
            <el-descriptions-item label="Updated At">{{ formatTimestamp(selectedRecord.updatedAt) }}</el-descriptions-item>
          </el-descriptions>

          <OrderRefundPanel v-if="detailVisible && selectedRecord.id != null" :key="selectedRecord.id" :order-id="selectedRecord.id"
            :email="selectedRecord.email || ''" :transaction-id="selectedRecord.transactionId || ''"
            :payment-method="selectedRecord.paymentMethod || ''" @updated="refreshSelectedOrder" />

          <el-divider content-position="left">Product</el-divider>
          <div v-if="selectedRecord.product" class="nested-content">
            <img v-if="selectedRecord.product.garminImageUrl" :src="selectedRecord.product.garminImageUrl" alt="Product" class="nested-thumb" />
            <el-descriptions :column="2" size="small">
              <el-descriptions-item label="Name">{{ selectedRecord.product.name }}</el-descriptions-item>
              <el-descriptions-item label="App ID">{{ selectedRecord.product.appId }}</el-descriptions-item>
              <el-descriptions-item label="Design ID">{{ selectedRecord.product.designId }}</el-descriptions-item>
              <el-descriptions-item label="Price">${{ formatCurrency(selectedRecord.product.price) }}</el-descriptions-item>
              <el-descriptions-item v-if="selectedRecord.product.garminStoreUrl" label="Store">
                <a :href="selectedRecord.product.garminStoreUrl" target="_blank" class="product-link">Open</a>
              </el-descriptions-item>
            </el-descriptions>
          </div>
          <div v-else class="empty-sub">{{ selectedRecord.orderProductName || 'No product info' }}</div>

          <el-divider content-position="left">App Bundles</el-divider>
          <div v-if="recordBundles(selectedRecord).length" class="bundle-list-detail">
            <div v-for="bundle in recordBundles(selectedRecord)" :key="bundle.bundleId" class="bundle-detail-item">
              <el-descriptions :column="2" size="small">
                <el-descriptions-item label="Bundle ID">{{ bundle.bundleId }}</el-descriptions-item>
                <el-descriptions-item label="Name">{{ bundle.bundleName }}</el-descriptions-item>
                <el-descriptions-item label="Type">{{ bundle.bundleType || 'custom' }}</el-descriptions-item>
                <el-descriptions-item label="Status">{{ bundle.isActive === 1 ? 'Active' : 'Inactive' }}</el-descriptions-item>
                <el-descriptions-item label="Desc" :span="2">
                  <div class="multiline">{{ bundle.bundleDesc }}</div>
                </el-descriptions-item>
                <el-descriptions-item label="Price">${{ formatCurrency(bundle.price) }}</el-descriptions-item>
                <el-descriptions-item label="Owner">{{ bundle.user?.username || '—' }}</el-descriptions-item>
              </el-descriptions>
            </div>
          </div>
          <div v-else class="empty-sub">No bundle info</div>
        </template>
        <template #footer>
          <span class="dialog-footer">
            <el-button type="primary" @click="detailVisible = false">Close</el-button>
          </span>
        </template>
      </el-dialog>

      <!-- Pagination -->
      <div class="pagination-container" v-if="pageData.total > 0">
        <div class="pagination-info">
          Showing {{ (pageData.pageNum - 1) * pageData.pageSize + 1 }} to 
          {{ Math.min(pageData.pageNum * pageData.pageSize, pageData.total) }} of 
          {{ pageData.total }} results
        </div>
        <div class="pagination-controls">
          <el-pagination
            background
            layout="prev, pager, next"
            :current-page="pageData.pageNum"
            :page-size="pageData.pageSize"
            :total="pageData.total"
            @current-change="changePage"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { ref, onMounted, computed } from 'vue'
import { presets, historyQuery, readFilters } from './historyFilters'
import { useRoute, useRouter } from 'vue-router'
import AppSearchSelect from '@/components/common/AppSearchSelect.vue'
import AppProductInfo from '@/components/common/AppProductInfo.vue'
import MobileRecordList from '@/components/common/MobileRecordList.vue'
import ResponsiveTableShell from '@/components/common/ResponsiveTableShell.vue'
import { adSource, orderAmount, taxAmount, paidAmount, shareAmount } from './orderPayment'
import OrderTabs from './OrderTabs.vue'
import OrderRefundPanel from '@/components/orders/OrderRefundPanel.vue'
import { getPurchaseRecordPageList } from '@/api/purchase'
import type { PurchaseRecordVO, PageResponse } from '@/types/api'
import { formatGiftPayoutStatus } from './giftEntitlementCommission.mjs'
import { formatCountry } from '@/utils/country'

const purchaseRecords = ref<PurchaseRecordVO[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const route = useRoute()
const router = useRouter()
const filters = ref(readFilters(route.query))
const advancedCount = computed(() => {
  const f = filters.value
  return [f.origin, f.countryCode, f.adSource, f.zeroAmount, f.minAmount, f.maxAmount].filter(Boolean).length
})
const advanced = ref(advancedCount.value > 0)
const fields = [
  { key: 'environment', label: '订单环境', options: [['production','正式订单'],['test','测试订单'],['all','全部']] },
  { key: 'orderType', label: '订单类型', options: [['regular','非订阅'],['single','单个表盘'],['bundle','表盘合集'],['subscription','会员订阅'],['all','全部']] },
  { key: 'paymentMethod', label: '支付方式', options: [
    ['','全部'],['apple','App Store'],['card','银行卡'],['paypal','PayPal'],['apple_pay','Apple Pay'],
    ['google_pay','Google Pay'],['wechat','微信'],['alipay','支付宝'],['gift','赠送'],['credit','Credit'],['points','积分'],['paddle','Paddle'],
  ] },
  { key: 'status', label: '订单状态', options: [['','全部'],['1','成功'],['2','失败'],['3','已退款']] },
] as const
const shortcuts = ['今天','昨天','近 7 天','近 30 天'].map((text, i) => ({
  text, value: () => {
    const start = new Date(), end = new Date()
    start.setDate(start.getDate() - [0,1,6,29][i])
    if (i === 1) end.setDate(end.getDate() - 1)
    return [start, end]
  },
}))
const purchaseOrigins = [
  { value: 'wristo-cn-points', label: '积分' },
  { value: 'wristo-cn-api', label: '国内网站支付宝' },
  { value: 'wechat-virtual', label: '微信虚拟支付' },
  ...[
    'app_store', 'app_store_test', 'store', 'store_cart', 'shop_code', 'promotion', 'webhook', 'crontab', 'studio',
    'wechat-membership-sync', 'gift:taobao', 'gift:xiaohongshu', 'gift:xianyu', 'gift:wristo_cn', 'gift:other'
  ].map(value => ({ value, label: value }))
]
const detailVisible = ref(false)
const selectedRecord = ref<PurchaseRecordVO | null>(null)
const pageData = ref<PageResponse<PurchaseRecordVO>>({
  pageNum: 1,
  pageSize: 10,
  total: 0,
  pages: 0,
  list: []
})

const formatTimestamp = (dateString: string): string => {
  const date = new Date(dateString)
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).replace(/\//g, '-')
}

// removed masked username helper; we display full email per requirement

const formatProduct = (record: PurchaseRecordVO): string => {
  if (record.orderProductName) return record.orderProductName
  if (record.isBundle && record.bundle) {
    return record.bundle.bundleName
  } else if (record.product) {
    return record.product.name
  }
  if (record.origin === 'wechat-membership-sync') return '微信会员'
  return 'Unknown Product'
}

const formatDevice = (record: PurchaseRecordVO | null): string => {
  if (!record) return '-'
  return record.deviceDisplayName || record.partNumber || '-'
}

const recordBundles = (record: PurchaseRecordVO | null) => {
  if (!record) return []
  return record.bundle ? [record.bundle] : []
}

const formatBundleNames = (record: PurchaseRecordVO): string => {
  const bundles = recordBundles(record)
  if (bundles.length <= 2) {
    return bundles.map((bundle) => bundle.bundleName).join(', ')
  }
  return `${bundles.slice(0, 2).map((bundle) => bundle.bundleName).join(', ')} +${bundles.length - 2}`
}

const getStatusClass = (status: number): string => {
  return status === 1 ? 'success' : 'failed'
}

// Payment tag helpers
type PaymentMeta = { label: string; color: string; bg: string; border: string }
const paymentMeta = (method?: string | null): PaymentMeta => {
  const key = (method || '').toLowerCase()
  switch (key) {
    case 'card':
    case 'stripe':
      return { label: 'Card', color: '#635bff', bg: 'rgba(99,91,255,0.1)', border: 'rgba(99,91,255,0.35)' }
    case 'paypal':
      return { label: 'PayPal', color: '#003087', bg: 'rgba(0,48,135,0.08)', border: 'rgba(0,48,135,0.3)' }
    case 'apple':
      return { label: 'App Store', color: '#000000', bg: 'rgba(0,0,0,0.08)', border: 'rgba(0,0,0,0.25)' }
    case 'apple_pay':
    case 'applepay':
      return { label: 'Apple Pay', color: '#000000', bg: 'rgba(0,0,0,0.08)', border: 'rgba(0,0,0,0.25)' }
    case 'google_pay':
    case 'googlepay':
      return { label: 'Google Pay', color: '#1a73e8', bg: 'rgba(26,115,232,0.08)', border: 'rgba(26,115,232,0.3)' }
    case 'alipay':
      return { label: 'Alipay', color: '#1677ff', bg: 'rgba(22,119,255,0.08)', border: 'rgba(22,119,255,0.3)' }
    case 'wechat':
    case 'wechat_pay':
      return { label: 'WeChat Pay', color: '#07c160', bg: 'rgba(7,193,96,0.08)', border: 'rgba(7,193,96,0.3)' }
    case 'credit':
      return { label: 'Credit', color: '#6f42c1', bg: 'rgba(111,66,193,0.08)', border: 'rgba(111,66,193,0.3)' }
    case 'gift':
      return { label: 'Gift', color: '#b45309', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.35)' }
    default:
      return { label: (method || 'Unknown').toUpperCase(), color: '#6c757d', bg: 'rgba(108,117,125,0.08)', border: 'rgba(108,117,125,0.3)' }
  }
}
const paymentLabel = (method?: string | null): string => paymentMeta(method).label
const paymentTagStyle = (method?: string | null) => {
  const m = paymentMeta(method)
  return {
    color: m.color,
    backgroundColor: m.bg,
    borderColor: m.border,
  } as Record<string, string>
}

const formatInPayout = (record: PurchaseRecordVO | null): string => {
  if (!record) return '-'
  if (record.paymentMethod === 'apple') return 'N/A'
  if ((record.paymentMethod || '').toLowerCase() === 'gift') return formatGiftPayoutStatus(record)
  return record.inPayout === 1 ? 'Yes' : 'No'
}

const originBadgeStyle = (origin?: string | null) => {
  const key = (origin || '').toLowerCase()
  if (key.startsWith('gift:')) {
    return {
      color: '#b45309',
      backgroundColor: '#fffbeb',
      borderColor: '#fde68a',
    } as Record<string, string>
  }
  const styles: Record<string, { color: string; bg: string; border: string }> = {
    store: { color: '#047857', bg: '#ecfdf5', border: '#a7f3d0' },
    store_cart: { color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe' },
    shop_code: { color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe' },
    promotion: { color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
    webhook: { color: '#be123c', bg: '#fff1f2', border: '#fecdd3' },
    crontab: { color: '#0f766e', bg: '#f0fdfa', border: '#99f6e4' },
    studio: { color: '#4338ca', bg: '#eef2ff', border: '#c7d2fe' },
  }
  const style = styles[key] || { color: '#4b5563', bg: '#f9fafb', border: '#d1d5db' }
  return {
    color: style.color,
    backgroundColor: style.bg,
    borderColor: style.border,
  } as Record<string, string>
}

const formatCurrency = (amount: number): string => {
  return amount.toFixed(2)
}

let requestId = 0
const fetchPurchaseRecords = async (pageNum: number = 1) => {
  const id = ++requestId
  try {
    loading.value = true
    error.value = null

    const queryDto = historyQuery(filters.value, pageNum)
    const query = Object.fromEntries(Object.entries(queryDto)
      .filter(([key, value]) => key !== 'pageSize' && value != null)
      .map(([key, value]) => [key, String(value)]))
    await router.replace({ query })
    if (id !== requestId) return
    const response = await getPurchaseRecordPageList(queryDto)
    if (id !== requestId) return

    if (response.code === 0 && response.data) {
      pageData.value = response.data
      purchaseRecords.value = response.data.list
    } else {
      error.value = response.msg || 'Failed to fetch purchase records'
    }
  } catch (err) {
    if (id !== requestId) return
    error.value = 'Network error occurred'
    console.error('Error fetching purchase records:', err)
  } finally {
    if (id === requestId) loading.value = false
  }
}

const changePage = (newPage: number) => {
  if (newPage >= 1 && newPage <= pageData.value.pages) {
    fetchPurchaseRecords(newPage)
  }
}

const refreshSelectedOrder = async () => {
  const id = selectedRecord.value?.id
  await fetchPurchaseRecords(pageData.value.pageNum)
  const updated = purchaseRecords.value.find(row => row.id === id)
  if (updated && selectedRecord.value?.id === id) selectedRecord.value = updated
}

const openDetail = (record: PurchaseRecordVO) => {
  selectedRecord.value = record
  detailVisible.value = true
}

const applyPreset = ([, environment, orderType, status]: typeof presets[number]) => {
  Object.assign(filters.value, { environment, orderType, status })
  fetchPurchaseRecords(1)
}
const resetFilters = () => {
  filters.value = readFilters()
  advanced.value = false
  fetchPurchaseRecords(1)
}

onMounted(() => fetchPurchaseRecords(Math.max(1, Number(route.query.pageNum) || 1)))
</script>

<style scoped>
.history-grid { display:grid; width:100%; grid-template-columns:repeat(3,minmax(0,1fr)) minmax(260px,1.25fr); gap:14px; }
.history-grid label { display:flex; flex-direction:column; gap:6px; font-size:13px; min-width:0; }
.history-grid :deep(.el-date-editor) { width:100%; min-width:0; box-sizing:border-box; }
.presets,.order-tags { display:flex; flex-wrap:wrap; gap:6px; }
.presets { margin-bottom:16px; }
.presets [aria-pressed="true"] { background:var(--el-color-primary-light-9); color:var(--el-color-primary); border-color:currentColor; }
.subscription { color:#7940b9; background:#f7f1ff; border-color:#dbc4f5; }
@media(max-width:1100px) { .history-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media(max-width:680px) { .history-grid { grid-template-columns:minmax(0,1fr); } }

.account-page {
  padding: 32px;
  background: #fff;
  min-height: 300px;
}

.filters { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
.filter-input { padding: 8px 10px; border: 1px solid #dee2e6; border-radius: 6px; width: 220px; }
.filter-btn { padding: 8px 12px; border-radius: 6px; border: 1px solid #ced4da; background: #f8f9fa; cursor: pointer; }
.filter-btn.primary { background: #0d6efd; color: #fff; border-color: #0d6efd; }

.loading-container {
  text-align: center;
  padding: 40px;
  color: #666;
}

.error-message {
  background: #f8d7da;
  border: 1px solid #f5c6cb;
  border-radius: 8px;
  padding: 16px;
  margin: 24px 0;
  color: #721c24;
}

.retry-btn {
  background: #007bff;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  margin-top: 8px;
}

.retry-btn:hover {
  background: #0056b3;
}

.table-container {
  margin-top: 24px;
  overflow-x: auto;
}

.purchase-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border-radius: 8px;
  overflow: hidden;
}

.purchase-table th {
  background: #f8f9fa;
  padding: 12px 16px;
  font-weight: 600;
  color: #495057;
  border-bottom: 2px solid #dee2e6;
  font-size: 14px;
}

.purchase-table td {
  padding: 12px 16px;
  border-bottom: 1px solid #dee2e6;
  color: #212529;
  font-size: 14px;
}

.purchase-table tbody tr:hover {
  background: #f8f9fa;
}

.purchase-table th,
.purchase-table td {
  text-align: center;
  vertical-align: middle;
}

.status-badge {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
}

.status-badge.success {
  background: #d4edda;
  color: #155724;
}

.status-badge.failed {
  background: #f8d7da;
  color: #721c24;
}

.pay-tag {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.3px;
  text-transform: uppercase;
}

.origin-badge {
  display: inline-block;
  max-width: 112px;
  padding: 4px 10px;
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pagination-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding: 16px 0;
}

.pagination-info {
  color: #6c757d;
  font-size: 14px;
}

.pagination-controls {
  display: flex;
  align-items: center;
  gap: 16px;
}

.page-btn {
  background: #007bff;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.page-btn:hover:not(:disabled) {
  background: #0056b3;
}

.page-btn:disabled {
  background: #6c757d;
  cursor: not-allowed;
}

.page-info {
  color: #495057;
  font-size: 14px;
  font-weight: 500;
}

.product-image {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #e9ecef;
  transition: transform 0.2s ease;
}

.product-image:hover {
  transform: scale(1.1);
}

.no-image-placeholder {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #f8f9fa;
  border: 2px solid #e9ecef;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #6c757d;
  text-align: center;
  line-height: 1;
}

.product-link {
  color: #007bff;
  text-decoration: none;
  font-weight: 500;
  transition: color 0.2s ease;
}

.product-link:hover {
  color: #0056b3;
  text-decoration: underline;
}

.product-name {
  color: #212529;
  font-weight: 500;
}

/* Responsive design */
/* Details dialog */
.details-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
}
.detail-item {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 1px dashed #e9ecef;
}
.detail-item .k {
  color: #6c757d;
}
.detail-item .v {
  color: #212529;
  font-weight: 500;
  word-break: break-all;
  text-align: right;
}

.nested-section {
  margin-top: 16px;
  padding-top: 8px;
  border-top: 2px solid #f1f3f5;
}
.nested-title {
  margin: 0 0 8px 0;
  font-size: 14px;
  color: #495057;
}
.nested-content {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.nested-thumb {
  width: 64px;
  height: 64px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e9ecef;
}
.nested-fields > div { padding: 2px 0; }

.bundle-products {
  margin-top: 10px;
}
.bundle-list-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.bundle-detail-item {
  padding: 12px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #fafafa;
}
.bp-title {
  font-weight: 600;
  color: #495057;
  margin-bottom: 6px;
}
.bundle-products ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.bundle-products li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed #e9ecef;
}
.bp-thumb {
  width: 28px;
  height: 28px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid #e9ecef;
}
.bp-name { color: #212529; }

/* preserve newlines and wrapping for multiline text in descriptions */
.multiline {
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 768px) {
  .account-page {
    padding: 0;
  }

  .table-container {
    margin-top: 16px;
    overflow-x: visible;
  }

  .order-mobile-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .order-mobile-title {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  .order-mobile-email {
    min-width: 0;
    color: #212529;
    font-size: 14px;
    font-weight: 700;
    word-break: break-word;
  }

  .order-mobile-product {
    min-width: 0;
  }

  .purchase-table {
    font-size: 12px;
  }

  .purchase-table th,
  .purchase-table td {
    padding: 8px 12px;
  }

  .product-image,
  .no-image-placeholder {
    width: 32px;
    height: 32px;
  }

  .pagination-container {
    flex-direction: column;
    gap: 12px;
  }
}
</style> 
