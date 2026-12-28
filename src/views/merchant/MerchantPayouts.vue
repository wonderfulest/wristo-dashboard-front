<template>
  <div class="merchant-payouts-page">
    <div class="page-header">
      <div class="actions">
        <el-button :loading="loading" @click="fetchData">刷新</el-button>
      </div>
    </div>

    <ListSearchPanel>
      <div class="list-search-field">
        <span class="list-search-label">用户</span>
        <UserSelect aria-label="用户" v-model="searchUserId" placeholder="按用户搜索" @change="handleUserChange" />
      </div>
      <div class="list-search-field">
        <span class="list-search-label">排序字段</span>
        <el-select aria-label="排序字段" v-model="sortField" placeholder="排序字段" style="width: 200px; margin-right: 12px;">
          <el-option label="累计收入($)" value="total_income_to_date" />
          <el-option label="当前可提现($)" value="current_balance" />
        </el-select>
      </div>
      <div class="list-search-field">
        <span class="list-search-label">排序方式</span>
        <el-select aria-label="排序方式" v-model="sortOrder" placeholder="排序" style="width: 140px; margin-right: 12px;">
          <el-option label="降序" value="desc" />
          <el-option label="升序" value="asc" />
        </el-select>
      </div>
      <template #query>
        <el-button type="primary" @click="handleSearch">查询</el-button>
        <el-button @click="handleReset">重置</el-button>
      </template>
    </ListSearchPanel>

    <div class="table-scroll" role="region" aria-label="商家结算表格，可横向滚动" tabindex="0">
    <el-table :data="rows" style="width: 100%" v-loading="loading">
      <TableActionColumn>
        <template #default="{ row }">
          <el-button
            size="small"
            type="success"
            :disabled="!canPay(row) || loading || payLoadingId !== null"
            :loading="payLoadingId === row.userId"
            @click="handlePay(row)"
            style="margin-left: 8px;"
          >登记已打款</el-button>
        </template>
      </TableActionColumn>

      <el-table-column prop="userId" label="商户 ID" min-width="100">
        <template #default="{ row }">
          {{ row.userId }}
        </template>
      </el-table-column>
      <el-table-column label="用户名" min-width="100">
        <template #default="{ row }">
          <span class="username">{{ row.user?.username || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="邮箱" min-width="160">
        <template #default="{ row }">
          {{ row.user?.email || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="累计收入($)" min-width="120" header-align="right" align="right">
        <template #default="{ row }">
          {{ formatMoney(row.totalIncomeToDate) }}
        </template>
      </el-table-column>
      <el-table-column label="当前可提现($)" min-width="120" header-align="right" align="right">
        <template #default="{ row }">
          {{ formatMoney(row.currentBalance) }}
        </template>
      </el-table-column>
      <el-table-column label="下次应结($)" min-width="120" header-align="right" align="right">
        <template #default="{ row }">
          {{ formatMoney(row.nextPayoutAmount) }}
        </template>
      </el-table-column>
      <el-table-column label="打款方式" min-width="120">
        <template #default="{ row }">
          {{ row.payoutMethod }}
        </template>
      </el-table-column>
      <el-table-column label="打款账号" min-width="120">
        <template #default="{ row }">
          {{ row.payoutAccount }}
        </template>
      </el-table-column>
      <el-table-column prop="nextPayDay" label="下个结算日" width="100" />
      <el-table-column label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="statusType(row.payoutStatus)">{{ row.payoutStatusDesc || row.payoutStatus }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="updatedAt" label="更新时间" width="180" >
        <template #default="{ row }">
          {{ formatDateTime(row.updatedAt) }}
        </template>
      </el-table-column>
    </el-table>
    </div>

    <div class="pagination-bar">
      <el-pagination
        background
        layout="total, sizes, prev, pager, next, jumper"
        :current-page="query.pageNum"
        :page-size="query.pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        @current-change="handlePageChange"
        @size-change="handleSizeChange"
      />
    </div>

    <div v-if="!loading && rows.length === 0" class="empty">
      暂无结算数据
    </div>
  </div>
</template>

<script setup lang="ts">
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { pagePayouts, handlePayoutPaid, type PayoutPageQueryDTO } from '@/api/payout'
import type { PayoutVO } from '@/types/payout'
import UserSelect from '@/components/users/UserSelect.vue'

const loading = ref(false)
const rows = ref<PayoutVO[]>([])
const total = ref(0)
let revision = 0
let disposed = false
onBeforeUnmount(() => {
  disposed = true
  revision++
})

const query = ref<PayoutPageQueryDTO>({
  pageNum: 1,
  pageSize: 20,
  orderBy: 'total_income_to_date desc',
  userId: undefined,
})

const searchUserId = ref<number | undefined>(undefined)

const handleUserChange = (val?: number) => {
  query.value.userId = val
  query.value.pageNum = 1
  handleSearch()
}

const sortField = ref<'total_income_to_date' | 'current_balance'>('total_income_to_date')
const sortOrder = ref<'asc' | 'desc'>('desc')

const updateOrderBy = () => {
  query.value.orderBy = `${sortField.value} ${sortOrder.value}`
}

const fetchData = async () => {
  if (disposed) return
  const request = ++revision
  loading.value = true
  try {
    const res = await pagePayouts({ ...query.value })
    if (request !== revision) return
    if (res.code === 0 && Array.isArray(res.data?.list)) {
      rows.value = res.data.list
      total.value = res.data.total
    } else {
      rows.value = []
      total.value = 0
      ElMessage.error(res.msg || '获取结算列表失败')
    }
  } catch {
    if (request !== revision) return
    rows.value = []
    total.value = 0
    ElMessage.error('获取结算列表失败')
  } finally {
    if (request === revision) loading.value = false
  }
}

const statusType = (status?: string) => {
  switch ((status || '').toLowerCase()) {
    case 'paid':
      return 'success'
    case 'settled':
      return 'warning'
    case 'failed':
      return 'danger'
    default:
      return ''
  }
}

const formatMoney = (val?: number) => {
  if (val == null) return '-'

  return Number.isFinite(Number(val)) ? Number(val).toFixed(2) : '-'
}

const formatDateTime = (date?: string) => {
  if (!date) return '-'
  return new Date(date).toLocaleString()
}

onMounted(fetchData)

const handlePageChange = (page: number) => {
  query.value.pageNum = page
  fetchData()
}

const handleSizeChange = (size: number) => {
  query.value.pageSize = size
  query.value.pageNum = 1
  fetchData()
}

const handleSearch = () => {
  updateOrderBy()
  query.value.pageNum = 1
  fetchData()
}

const handleReset = () => {
  sortField.value = 'total_income_to_date'
  sortOrder.value = 'desc'
  searchUserId.value = undefined
  query.value = {
    pageNum: 1,
    pageSize: query.value.pageSize,
    orderBy: 'total_income_to_date desc',
    userId: undefined,
  }
  fetchData()
}

const canPay = (row: PayoutVO) => {
  return row.payoutStatus === 'settled' && Number.isSafeInteger(row.userId) && row.userId > 0 &&
    Boolean(row.paddlePayoutId?.trim()) && /^[A-Za-z]{3}$/.test(row.currencyCode || '') &&
    Number.isFinite(Number(row.nextPayoutAmount)) && Number(row.nextPayoutAmount) > 0
}

const payLoadingId = ref<number | null>(null)
const handlePay = async (row: PayoutVO) => {
  if (disposed || loading.value || payLoadingId.value !== null || !canPay(row) || !row.paddlePayoutId) return
  const seen = revision
  const userId = row.userId
  const confirmation = {
    paddlePayoutId: row.paddlePayoutId,
    nextPayoutAmount: Number(row.nextPayoutAmount),
    currencyCode: row.currencyCode
  }
  payLoadingId.value = userId
  try {
    try {
      await ElMessageBox.confirm(
        `请核对已完成的外部转账。商户 ${row.user?.username || '-'}（ID ${userId}），结算期 ${confirmation.paddlePayoutId}，金额 ${confirmation.currencyCode} ${formatMoney(confirmation.nextPayoutAmount)}。登记后将扣减账面余额，系统不会发起转账。`,
        '登记已打款',
        { type: 'warning', confirmButtonText: '已核对，登记', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    if (seen !== revision) return
    try {
      const res = await handlePayoutPaid(userId, confirmation)
      if (disposed) return
      if (res.code === 0 && res.data === true) ElMessage.success('已登记打款')
      else ElMessage.error(res.msg || '打款登记失败，请核对结算状态')
    } catch {
      if (!disposed) ElMessage.warning('请核对最新结算状态，系统不会自动重试登记')
    }
    await fetchData()
  } finally {
    if (!disposed) payLoadingId.value = null
  }
}
</script>

<style scoped>
.merchant-payouts-page {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.user-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.username {
  font-weight: 500;
}

.empty {
  text-align: center;
  color: #999;
  padding: 24px 0;
}

.filters {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
