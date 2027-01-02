<template>
    <div class="header">
      <ListSearchPanel>
        <div class="list-search-field list-search-field--wide">
          <span class="list-search-label">应用名称 / ID</span>
          <AppSearchSelect aria-label="应用名称 / ID" v-model="searchProductId" width="280px" />
        </div>
        <div class="list-search-field">
          <span class="list-search-label">设计师</span>
          <UserSelect aria-label="设计师"
            v-model="searchUserId"
            :role-authorities="['ROLE_DESIGNER']"
            placeholder="按设计师搜索"
            @change="handleSearch"
          />
        </div>
        <div class="list-search-field">
          <span class="list-search-label">状态</span>
          <el-select aria-label="状态" v-model="searchStatus" placeholder="选择打包状态（可多选）" style="width: 200px" multiple clearable collapse-tags>
            <el-option
              v-for="option in getPackagingStatusOptions()"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>
        </div>
        <template #query>
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="handleReset">重置</el-button>
        </template>
      </ListSearchPanel>
    </div>

    <div class="table-actions">
      <el-button type="danger" :loading="clearing" :disabled="loading || submittingRequeue" @click="clearAll">一键清空</el-button>
      <el-button
        type="primary"
        :disabled="selectedPackagingLogs.length === 0"
        @click="openBatchRequeueDialog"
      >
        批量重新提交
      </el-button>
      <span class="selection-tip" v-if="selectedPackagingLogs.length > 0">
        已选择 {{ selectedPackagingLogs.length }} 条
      </span>
    </div>

    <el-table
      :data="packagingLogs"
      style="width: 100%"
      v-loading="loading"
      @selection-change="handleSelectionChange"
    >
      <TableActionColumn>
        <template #default="{ row }">
          <div style="display: flex; gap: 8px;">
            <el-button type="primary" link @click="handleViewDetails(row)">查看详情</el-button>
            <el-button type="danger" link :disabled="!row.product?.designId" @click="openRejectDialog(row)">拒绝</el-button>
            <el-button type="primary" link @click="openRequeueDialog(row)">重新提交打包任务</el-button>
            <el-popconfirm
              :title="`确定删除打包记录 ${row.id} 吗？`"
              confirm-button-text="删除"
              cancel-button-text="取消"
              @confirm="deletePackagingLog(row)"
            >
              <template #reference>
                <el-button type="danger" link>删除记录</el-button>
              </template>
            </el-popconfirm>
          </div>
        </template>
      </TableActionColumn>

      <el-table-column type="selection" width="48" />
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column label="打包类型" width="100">
        <template #default="{ row }">
          {{ row.type || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="设备 ID" width="140">
        <template #default="{ row }">
          {{ row.deviceId || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="产品信息" min-width="320">
        <template #default="{ row }">
          <AppProductInfo :product="row.product" :thumb-size="56" />
          <PrgProgress v-if="row.product?.appId && !row.deviceId" :key="row.product.appId" :app-id="row.product.appId" />
        </template>
      </el-table-column>
      <el-table-column label="设计师" width="140">
        <template #default="{ row }">
          {{ row.product?.user?.username || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="打包状态" width="120">
        <template #default="{ row }">
          <StatusTag :status="row.packagingStatus" />
        </template>
      </el-table-column>
      <el-table-column label="处理时长" width="140">
        <template #default="{ row }">
          {{ formatProcessingDuration(row.processingDurationMs, row.processingStartedAt) }}
        </template>
      </el-table-column>
      <el-table-column label="错误信息" min-width="200">
        <template #default="{ row }">
          <el-tooltip v-if="row.errorMessage" :content="row.errorMessage" placement="top">
            <span class="error-message">{{ row.errorMessage }}</span>
          </el-tooltip>
          <span v-else class="no-error">-</span>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" width="180">
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="更新时间" width="180">
        <template #default="{ row }">
          {{ formatDateTime(row.updatedAt) }}
        </template>
      </el-table-column>
      <el-table-column label="版本" width="80">
        <template #default="{ row }">
          {{ row.version }}
        </template>
      </el-table-column>
      <el-table-column label="队列优先级" width="120">
        <template #default="{ row }">
          <span v-if="row.priority !== null && row.priority !== undefined">{{ row.priority }}</span>
          <span v-else class="no-error">未在队列中</span>
        </template>
      </el-table-column>
    </el-table>

    <!-- 分页 -->
    <div class="pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>

    <!-- 详情对话框 -->
    <el-dialog
      v-model="detailDialogVisible"
      title="打包记录详情"
      width="900px"
    >
      <div v-if="selectedLog" class="detail-content">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="记录ID">{{ selectedLog.id }}</el-descriptions-item>
          <el-descriptions-item label="打包状态">
            <StatusTag :status="selectedLog.packagingStatus" />
          </el-descriptions-item>
          <el-descriptions-item label="打包类型">{{ selectedLog.type || '-' }}</el-descriptions-item>
          <el-descriptions-item label="设备 ID">{{ selectedLog.deviceId || '-' }}</el-descriptions-item>
          <el-descriptions-item label="产品名称">{{ selectedLog.product?.name || '-' }}</el-descriptions-item>
          <el-descriptions-item label="产品ID">{{ selectedLog.product?.appId || '-' }}</el-descriptions-item>
          <el-descriptions-item label="设计ID">{{ selectedLog.product?.designId || '-' }}</el-descriptions-item>
          <el-descriptions-item label="价格">{{ selectedLog.product?.price != null ? `$${selectedLog.product.price}` : '-' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间" :span="2">{{ formatDateTime(selectedLog.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="更新时间" :span="2">{{ formatDateTime(selectedLog.updatedAt) }}</el-descriptions-item>
          <el-descriptions-item label="开始处理" :span="2">
            {{ selectedLog.processingStartedAt ? formatDateTime(selectedLog.processingStartedAt) : '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="结束处理" :span="2">
            {{ selectedLog.processingFinishedAt ? formatDateTime(selectedLog.processingFinishedAt) : '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="处理时长" :span="2">
            {{ formatProcessingDuration(selectedLog.processingDurationMs, selectedLog.processingStartedAt) }}
          </el-descriptions-item>
          <el-descriptions-item label="版本">{{ selectedLog.version }}</el-descriptions-item>
          <el-descriptions-item label="是否删除">{{ selectedLog.isDeleted === 1 ? '是' : '否' }}</el-descriptions-item>
          <el-descriptions-item label="是否激活">{{ selectedLog.isActive === 1 ? '是' : '否' }}</el-descriptions-item>
          <el-descriptions-item label="队列优先级" :span="2">
            <span v-if="selectedLog.priority !== null && selectedLog.priority !== undefined">{{ selectedLog.priority }}</span>
            <span v-else class="no-error">未在队列中</span>
          </el-descriptions-item>
          <el-descriptions-item label="错误信息" :span="2">
            <span v-if="selectedLog.errorMessage" class="error-message">{{ selectedLog.errorMessage }}</span>
            <span v-else class="no-error">无错误信息</span>
          </el-descriptions-item>
        </el-descriptions>
        <div class="build-log-section">
          <div class="build-log-title">最近一次打包日志文件</div>
          <a
            v-if="selectedLog.lastBuildLogPath"
            class="build-log-link"
            :href="selectedLog.lastBuildLogPath"
            target="_blank"
            rel="noopener noreferrer"
          >
            {{ selectedLog.lastBuildLogPath }}
          </a>
          <div v-else class="build-log-empty">暂无日志文件</div>
        </div>
      </div>
    </el-dialog>

    <!-- 拒绝对话框（必须填写原因） -->
    <el-dialog
      v-model="rejectDialogVisible"
      title="拒绝审核"
      width="520px"
    >
      <div v-if="rejectTargetRow">
        <div style="margin-bottom: 12px; color: #606266;">
          将拒绝产品：<b>{{ rejectTargetRow.product?.name || '-' }}</b>
          （设计ID：{{ rejectTargetRow.product?.designId || '-' }}）
        </div>
        <el-form label-position="top">
          <el-form-item label="拒绝原因" required>
            <el-input
              v-model="rejectReason"
              type="textarea"
              :rows="4"
              maxlength="300"
              show-word-limit
              placeholder="请填写拒绝原因，必填"
            />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="rejectDialogVisible = false" :disabled="submittingReject">取消</el-button>
          <el-button type="danger" @click="submitReject" :loading="submittingReject">确认拒绝</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 重新提交打包任务对话框 -->
    <el-dialog
      v-model="requeueDialogVisible"
      title="重新提交打包任务"
      width="520px"
    >
      <div v-if="requeueTargetRows.length > 0">
        <div style="margin-bottom: 12px; color: #606266;">
          <template v-if="requeueTargetRows.length === 1">
            将重新提交产品：<b>{{ requeueTargetRows[0].product?.name || '-' }}</b>
            （设计ID：{{ requeueTargetRows[0].product?.designId || '-' }}，打包记录ID：{{ requeueTargetRows[0].id }}）
          </template>
          <template v-else>
            将重新提交已选择的 <b>{{ requeueTargetRows.length }}</b> 条打包记录。
          </template>
        </div>
        <el-form label-position="top">
          <el-form-item label="优先级（整数，可为负数，数值越小越优先）" required>
            <el-input
              v-model.number="requeuePriority"
              type="number"
              max="9"
              placeholder="请输入不大于 9 的整数，可为负数，默认 5"
              style="width: 200px;"
            />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="requeueDialogVisible = false" :disabled="submittingRequeue">取消</el-button>
          <el-button type="primary" @click="submitRequeue" :loading="submittingRequeue">
            确认重新提交
          </el-button>
        </span>
      </template>
    </el-dialog>
</template>

<script setup lang="ts">
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import AppSearchSelect from '@/components/common/AppSearchSelect.vue'
import { getProduct } from '@/api/products'
import {useRoute} from 'vue-router'
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deleteProductPackagingLog, getProductPackagingLogsPage, requeueProductPackagingLog } from '@/api/products'
import { clearFinishedProductPackagingLogs } from '@/api/products'
import type { ProductPackagingLogVO } from '@/types/product'

import { getPackagingStatusOptions, formatPackagingStatusArray } from '@/utils/status'
import { PACKAGING_STATUS } from '@/types/product'
import { formatDateTime } from '@/utils/date'
import { formatProcessingDuration } from '@/utils/duration'
import StatusTag from '@/components/StatusTag.vue'
import { rejectDesignWithComment } from '@/api/design-review'
import UserSelect from '@/components/users/UserSelect.vue'
import PrgProgress from '@/views/products/PrgProgress.vue'
import AppProductInfo from '@/components/common/AppProductInfo.vue'

// 响应式数据
const clearing = ref(false)
const loading = ref(false)
const packagingLogs = ref<ProductPackagingLogVO[]>([])
const selectedPackagingLogs = ref<ProductPackagingLogVO[]>([])
const currentPage = ref(1)
const pageSize = ref(10)
const total = ref(0)

// 搜索条件
const initialAppId=Number(useRoute().query.appId)
const searchProductId = ref<number|undefined>(Number.isSafeInteger(initialAppId)&&initialAppId>0?initialAppId:undefined)
const searchUserId = ref<number | undefined>(undefined)
const searchStatus = ref<string[]>(searchProductId.value?[]:[
  PACKAGING_STATUS.INIT,
  PACKAGING_STATUS.PENDING,
  PACKAGING_STATUS.FAILED
])

// 详情对话框
const detailDialogVisible = ref(false)
const selectedLog = ref<ProductPackagingLogVO | null>(null)

// 拒绝对话框状态
const rejectDialogVisible = ref(false)
const rejectReason = ref('')
const submittingReject = ref(false)
const rejectTargetRow = ref<ProductPackagingLogVO | null>(null)

// 重新提交打包任务对话框状态
const requeueDialogVisible = ref(false)
const requeueTargetRows = ref<ProductPackagingLogVO[]>([])
const requeuePriority = ref<number | null>(5)
const submittingRequeue = ref(false)

// 获取打包记录列表
const fetchPackagingLogs = async () => {
  loading.value = true
  try {
    // Packaging logs store the database product ID, not the public appId.
    let productId: number | null = null
    if (searchProductId.value) {
      const product = await getProduct(searchProductId.value)
      if (product.code !== 0 || !product.data?.id) throw new Error('无法读取应用内部 ID')
      productId = product.data.id
    }
    const params = {
      pageNum: currentPage.value,
      pageSize: pageSize.value,
      productId,
      userId: typeof searchUserId.value === 'number' ? searchUserId.value : null,
      packagingStatus: searchStatus.value.length > 0 ? formatPackagingStatusArray(searchStatus.value) : null
    }

    const response = await getProductPackagingLogsPage(params)
    if (response.code === 0) {
      packagingLogs.value = response.data!.list
      total.value = response.data!.total
      selectedPackagingLogs.value = []
    } else {
      ElMessage.error(response.msg || '获取打包记录失败')
    }
  } catch (error) {
    console.error('获取打包记录失败:', error)
    ElMessage.error('获取打包记录失败')
  } finally {
    loading.value = false
  }
}

// 搜索
const handleSearch = () => {
  currentPage.value = 1
  fetchPackagingLogs()
}

// 重置
const handleReset = () => {
  searchProductId.value = undefined
  searchUserId.value = undefined
  searchStatus.value = []
  currentPage.value = 1
  fetchPackagingLogs()
}

// 分页处理
const handleSizeChange = (size: number) => {
  pageSize.value = size
  currentPage.value = 1
  fetchPackagingLogs()
}

const handleCurrentChange = (page: number) => {
  currentPage.value = page
  fetchPackagingLogs()
}

const clearAll = async () => {
  if (clearing.value || loading.value || submittingRequeue.value) return
  clearing.value = true
  try {
    try {
      await ElMessageBox.confirm('将清空所有已结束的打包记录（不限当前页和筛选结果），保留初始化、排队中、执行中及撤销中的任务，不删除打包产物。', '一键清空', {
        type: 'warning', confirmButtonText: '确认清空', cancelButtonText: '取消'
      })
    } catch {
      return
    }
    const res = await clearFinishedProductPackagingLogs()
    if (res.code !== 0) {
      ElMessage.error(res.msg || '清空失败')
      return
    }
    ElMessage.success(`已清空 ${res.data ?? 0} 条`)
    currentPage.value = 1
    await fetchPackagingLogs()
  } catch {
    ElMessage.error('清空失败，请刷新后重试')
  } finally {
    clearing.value = false
  }
}

const handleSelectionChange = (rows: ProductPackagingLogVO[]) => {
  selectedPackagingLogs.value = rows
}

// 查看详情
const handleViewDetails = (row: ProductPackagingLogVO) => {
  selectedLog.value = row
  detailDialogVisible.value = true
}

const deletePackagingLog = async (row: ProductPackagingLogVO) => {
  try {
    const res = await deleteProductPackagingLog(row.id)
    if (res.code === 0) {
      ElMessage.success('打包记录已删除')
      fetchPackagingLogs()
    } else {
      ElMessage.error(res.msg || '删除打包记录失败')
    }
  } catch (e) {
    // 错误提示由 axios 拦截器统一处理
  }
}

// 打开拒绝对话框
const openRejectDialog = (row: ProductPackagingLogVO) => {
  if (!row.product?.designId) {
    ElMessage.error('该打包记录缺少产品信息，无法拒绝')
    return
  }
  rejectTargetRow.value = row
  rejectReason.value = ''
  rejectDialogVisible.value = true
}

// 提交拒绝（必须填写原因）
const submitReject = async () => {
  if (!rejectTargetRow.value) return
  const designUid = rejectTargetRow.value.product?.designId
  if (!designUid) {
    ElMessage.error('该打包记录缺少设计ID，无法拒绝')
    return
  }
  if (!rejectReason.value || rejectReason.value.trim().length === 0) {
    ElMessage.error('必须填写拒绝原因')
    return
  }
  try {
    submittingReject.value = true
    const dto = {
      designUid,
      reviewComment: rejectReason.value.trim()
    }
    const res = await rejectDesignWithComment(dto)
    if (res.code === 0 && res.data === true) {
      ElMessage.success('已拒绝')
      rejectDialogVisible.value = false
      rejectReason.value = ''
      // 刷新列表
      fetchPackagingLogs()
    }
  } catch (e) {
    // 错误消息在 axios 拦截器里已处理
  } finally {
    submittingReject.value = false
  }
}

// 打开重新提交打包任务对话框
const openRequeueDialog = (row: ProductPackagingLogVO) => {
  requeueTargetRows.value = [row]
  requeuePriority.value = 5
  requeueDialogVisible.value = true
}

const openBatchRequeueDialog = () => {
  if (selectedPackagingLogs.value.length === 0) {
    ElMessage.warning('请先选择要重新提交的打包记录')
    return
  }
  requeueTargetRows.value = [...selectedPackagingLogs.value]
  requeuePriority.value = 5
  requeueDialogVisible.value = true
}

// 提交重新打包任务
const submitRequeue = async () => {
  if (requeueTargetRows.value.length === 0) return

  // 校验优先级 0-9 整数
  let priority = typeof requeuePriority.value === 'number' ? requeuePriority.value : 5
  if (!Number.isInteger(priority) || priority > 9) {
    ElMessage.error('优先级必须是不大于 9 的整数，可为负数，数值越小越优先')
    return
  }

  try {
    submittingRequeue.value = true
    let successCount = 0
    let failedCount = 0

    for (const row of requeueTargetRows.value) {
      try {
        const res = await requeueProductPackagingLog(row.id, priority)
        if (res.code === 0) {
          successCount += 1
        } else {
          failedCount += 1
        }
      } catch (e) {
        failedCount += 1
      }
    }

    if (successCount > 0 && failedCount === 0) {
      ElMessage.success(`已重新提交 ${successCount} 条打包任务到队列`)
      requeueDialogVisible.value = false
      fetchPackagingLogs()
    } else if (successCount > 0) {
      ElMessage.warning(`已重新提交 ${successCount} 条，${failedCount} 条失败`)
      requeueDialogVisible.value = false
      fetchPackagingLogs()
    } else {
      ElMessage.error('重新提交失败')
    }
  } catch (e) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    submittingRequeue.value = false
  }
}

// 初始化
onMounted(() => {
  fetchPackagingLogs()
})
</script>

<style lang="scss" scoped>
.packaging-logs-container {
  padding: 24px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;

  h2 {
    margin: 0;
    color: #333;
    font-size: 24px;
    font-weight: 600;
  }
}

.table-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.selection-tip {
  color: #606266;
  font-size: 13px;
}

.product-info {
  display: flex;
  align-items: center;
  gap: 12px;
  .product-thumb {
    width: 56px;
    height: 56px;
    object-fit: cover;
    border-radius: 6px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.08);
    flex: 0 0 56px;
  }
  .product-meta { min-width: 0; }
  .product-name {
    font-weight: 600;
    color: #333;
    margin-bottom: 4px;
    a { color: #409EFF; text-decoration: none; }
    a:hover { text-decoration: underline; }
  }

  .product-details {
    display: flex;
    gap: 12px;
    font-size: 12px;
    color: #666;

    span {
      background: #f5f5f5;
      padding: 2px 6px;
      border-radius: 4px;
    }
  }
}

.error-message {
  color: #f56c6c;
  font-size: 12px;
  word-break: break-all;
}

.no-error {
  color: #909399;
  font-style: italic;
}

.pagination {
  margin-top: 24px;
  display: flex;
  justify-content: center;
}

.detail-content {
  .error-message {
    color: #f56c6c;
    word-break: break-all;
  }

  .no-error {
    color: #909399;
    font-style: italic;
  }

  .build-log-section {
    margin-top: 16px;
  }

  .build-log-title {
    margin-bottom: 8px;
    color: #303133;
    font-size: 14px;
    font-weight: 600;
  }

  .build-log-link {
    display: block;
    padding: 12px;
    color: #409eff;
    background: #f5f7fa;
    border-radius: 6px;
    font-size: 12px;
    word-break: break-word;
  }

  .build-log-empty {
    padding: 16px;
    color: #909399;
    text-align: center;
    background: #f5f7fa;
    border-radius: 6px;
  }
}
</style>
