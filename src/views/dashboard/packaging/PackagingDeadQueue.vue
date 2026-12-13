<template>
  <div class="packaging-dead-queue-container">
    <div class="header">
      <ListSearchPanel>

        <template #actions>
          <el-button type="danger" :loading="deleting" :disabled="loading || submittingRequeue" @click="clearAll">一键清空</el-button>
          <el-button
            type="primary"
            :disabled="selectedDeadQueue.length === 0 || deleting || submittingRequeue"
            @click="openBatchRequeueDialog"
          >
            批量重提
          </el-button>
          <el-button
            type="warning"
            :disabled="deadQueue.length === 0 || deleting || submittingRequeue"
            @click="openRequeueAllDialog"
          >
            一键重提
          </el-button>
          <el-button
            type="danger"
            :disabled="selectedDeadQueue.length === 0 || loading || submittingRequeue"
            :loading="deleting"
            @click="deleteDeadTasks(selectedDeadQueue)"
          >批量删除</el-button>
          <el-button @click="fetchDeadQueue" :loading="loading" :disabled="deleting || submittingRequeue">刷新</el-button>
        </template>
      </ListSearchPanel>
    </div>

    <el-alert
      class="queue-alert"
      type="warning"
      :closable="false"
      show-icon
      title="重新提交后，任务会从失败队列移回打包队列。删除任务会保留打包历史记录。"
    />

    <div class="table-actions" v-if="selectedDeadQueue.length > 0">
      已选择 {{ selectedDeadQueue.length }} 条
    </div>

    <el-table
      :data="deadQueue.slice((currentPage - 1) * pageSize, currentPage * pageSize)"
      style="width: 100%"
      v-loading="loading"
      @selection-change="handleSelectionChange"
    >
      <TableActionColumn>
        <template #default="{ row }">
          <el-link
            v-if="row.lastBuildLogPath"
            class="build-log-link"
            type="primary"
            :underline="false"
            :href="row.lastBuildLogPath"
            target="_blank"
            rel="noopener noreferrer"
            title="查看该任务最近一次打包日志"
          >查看日志</el-link>
          <span v-else class="build-log-empty">暂无日志</span>
          <el-button type="primary" link :disabled="deleting || submittingRequeue" @click="openRequeueDialog(row)">重新提交</el-button>
          <el-button type="danger" link :disabled="loading || deleting || submittingRequeue" @click="deleteDeadTasks([row])">删除</el-button>
        </template>
      </TableActionColumn>

      <el-table-column type="selection" width="48" />
      <el-table-column prop="id" label="ID" width="80" />
      <el-table-column label="失败时间" width="180">
        <template #default="{ row }">
          {{ formatNullableDateTime(row.deadLetterAt) }}
        </template>
      </el-table-column>
      <el-table-column label="打包类型" width="180">
        <template #default="{ row }">
          {{ row.type === 'prg' ? `prg(${row.deviceId || '-'})` : row.type || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="产品信息" min-width="320">
        <template #default="{ row }">
          <AppProductInfo :product="row.product" :thumb-size="56" />
        </template>
      </el-table-column>
      <el-table-column label="设计师" width="140">
        <template #default="{ row }">
          {{ row.product?.user?.username || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="提交用户" min-width="180">
        <template #default="{ row }">
          <template v-if="row.submittedByUserId != null">
            <div>{{ row.submittedByUsername || '未命名用户' }}</div>
            <div class="submitter-id">ID：{{ row.submittedByUserId }}</div>
          </template>
          <span v-else>未记录</span>
        </template>
      </el-table-column>
      <el-table-column label="打包状态" width="120">
        <template #default="{ row }">
          <StatusTag :status="row.packagingStatus" />
        </template>
      </el-table-column>
      <el-table-column label="错误信息" min-width="220">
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
    </el-table>
    <el-pagination
      v-if="deadQueue.length > pageSize"
      v-model:current-page="currentPage"
      :page-size="pageSize"
      :total="deadQueue.length"
      layout="total, prev, pager, next"
    />

    <el-dialog v-model="requeueDialogVisible" title="重新提交失败任务" width="420px">
      <div v-if="requeueTargetRows.length > 0">
        <div class="dialog-tip">
          <template v-if="requeueTargetRows.length === 1">
            将重新提交打包记录 ID：<b>{{ requeueTargetRows[0].id }}</b>
            <span v-if="requeueTargetRows[0].product?.name">，产品：<b>{{ requeueTargetRows[0].product.name }}</b></span>
          </template>
          <template v-else>
            将重新提交 <b>{{ requeueTargetRows.length }}</b> 条失败任务。
          </template>
        </div>
        <el-form label-position="top">
          <el-form-item label="优先级（整数，可为负数，数值越小越优先）" required>
            <el-input
              v-model.number="requeuePriority"
              type="number"
              max="9"
              placeholder="请输入不大于 9 的整数，可为负数，默认 7"
              style="width: 200px;"
            />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="requeueDialogVisible = false" :disabled="submittingRequeue">取消</el-button>
          <el-button type="primary" @click="submitRequeue" :loading="submittingRequeue">确认重新提交</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getProductPackagingDeadQueue,
  requeueProductPackagingDeadQueueItem,
  removeProductPackagingDeadQueueItem
} from '@/api/products'
import { clearProductPackagingDeadQueue } from '@/api/products'
import type { ProductPackagingLogVO } from '@/types/product'
import { formatDateTime } from '@/utils/date'
import StatusTag from '@/components/StatusTag.vue'
import AppProductInfo from '@/components/common/AppProductInfo.vue'

const loading = ref(false)
const currentPage = ref(1)
const pageSize = 25
const deadQueue = ref<ProductPackagingLogVO[]>([])
const selectedDeadQueue = ref<ProductPackagingLogVO[]>([])
const deleting = ref(false)

const requeueDialogVisible = ref(false)
const requeueTargetRows = ref<ProductPackagingLogVO[]>([])
const requeuePriority = ref<number | null>(7)
const submittingRequeue = ref(false)

const formatNullableDateTime = (value: string | number | Date | null | undefined) => {
  return value ? formatDateTime(value) : '-'
}

const fetchDeadQueue = async () => {
  loading.value = true
  try {
    const res = await getProductPackagingDeadQueue()
    if (res.code === 0) {
      deadQueue.value = res.data || []
      currentPage.value = Math.min(currentPage.value, Math.ceil(deadQueue.value.length / pageSize) || 1)
      selectedDeadQueue.value = []
    } else {
      ElMessage.error(res.msg || '无法加载失败队列')
    }
  } catch (error) {
    console.error('无法加载失败队列:', error)
    ElMessage.error('无法加载失败队列')
  } finally {
    loading.value = false
  }
}

const clearAll = async () => {
  if (deleting.value || loading.value || submittingRequeue.value) return
  deleting.value = true
  try {
    try {
      await ElMessageBox.confirm('将清空全部失败队列项，保留打包历史记录，不影响正常打包任务队列。', '一键清空', {
        type: 'warning', confirmButtonText: '确认清空', cancelButtonText: '取消'
      })
    } catch {
      return
    }
    const res = await clearProductPackagingDeadQueue()
    if (res.code !== 0) {
      ElMessage.error(res.msg || '清空失败')
      return
    }
    ElMessage.success(`已清空 ${res.data ?? 0} 条`)
    await fetchDeadQueue()
  } catch {
    ElMessage.error('清空失败，请刷新后重试')
  } finally {
    deleting.value = false
  }
}

const handleSelectionChange = (rows: ProductPackagingLogVO[]) => {
  selectedDeadQueue.value = rows
}

const deleteDeadTasks = async (rows: ProductPackagingLogVO[]) => {
  if (deleting.value || submittingRequeue.value || rows.length === 0) return
  const targets = [...rows]
  deleting.value = true
  try {
    const description = targets.length === 1
      ? `作业 ID：${targets[0].id}`
      : `选中的 ${targets.length} 条作业`
    try {
      await ElMessageBox.confirm(
        `确认从失败队列删除${description}？仅移除失败队列项，保留打包历史记录。`,
        '删除失败任务',
        { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
      )
    } catch {
      return
    }

    let successCount = 0
    let failedCount = 0
    for (const row of targets) {
      try {
        const res = await removeProductPackagingDeadQueueItem(row.id)
        if (res.code === 0) successCount += 1
        else failedCount += 1
      } catch {
        failedCount += 1
      }
    }

    if (failedCount === 0) {
      ElMessage.success(`已删除 ${successCount} 条失败任务`)
    } else if (successCount > 0) {
      ElMessage.warning(`已删除 ${successCount} 条，${failedCount} 条失败，请重试`)
    } else {
      ElMessage.error(`删除失败，共 ${failedCount} 条，请重试`)
    }
    await fetchDeadQueue()
  } finally {
    deleting.value = false
  }
}

const openRequeueDialog = (row: ProductPackagingLogVO) => {
  requeueTargetRows.value = [row]
  requeuePriority.value = 7
  requeueDialogVisible.value = true
}

const openBatchRequeueDialog = () => {
  if (selectedDeadQueue.value.length === 0) {
    ElMessage.warning('请先选择要重新提交的失败任务')
    return
  }
  requeueTargetRows.value = [...selectedDeadQueue.value]
  requeuePriority.value = 7
  requeueDialogVisible.value = true
}

const openRequeueAllDialog = () => {
  if (deadQueue.value.length === 0) {
    ElMessage.warning('当前没有可重新提交的失败任务')
    return
  }
  requeueTargetRows.value = [...deadQueue.value]
  requeuePriority.value = 7
  requeueDialogVisible.value = true
}

const submitRequeue = async () => {
  if (requeueTargetRows.value.length === 0) return

  const value = typeof requeuePriority.value === 'number' ? requeuePriority.value : 5
  if (!Number.isInteger(value) || value > 9) {
    ElMessage.error('优先级必须是不大于 9 的整数，可为负数，数值越小越优先')
    return
  }

  try {
    submittingRequeue.value = true
    let successCount = 0
    let failedCount = 0

    for (const row of requeueTargetRows.value) {
      try {
        const res = await requeueProductPackagingDeadQueueItem(row.id, value)
        if (res.code === 0) {
          successCount += 1
        } else {
          failedCount += 1
        }
      } catch (error) {
        failedCount += 1
      }
    }

    if (successCount > 0 && failedCount === 0) {
      ElMessage.success(`已重新提交 ${successCount} 条失败任务到打包队列`)
      requeueDialogVisible.value = false
      fetchDeadQueue()
    } else if (successCount > 0) {
      ElMessage.warning(`已重新提交 ${successCount} 条，${failedCount} 条失败`)
      requeueDialogVisible.value = false
      fetchDeadQueue()
    } else {
      ElMessage.error('重新提交失败')
    }
  } catch (error) {
    // 错误由 axios 拦截器处理
  } finally {
    submittingRequeue.value = false
  }
}

onMounted(() => {
  fetchDeadQueue()
})
</script>

<style lang="scss" scoped>
.packaging-dead-queue-container {
  padding: 24px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  h2 {
    margin: 0;
    color: #333;
    font-size: 24px;
    font-weight: 600;
  }
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.queue-alert {
  margin-bottom: 16px;
}

.table-actions {
  margin-bottom: 12px;
  color: #606266;
  font-size: 13px;
}

.submitter-id {
  color: #909399;
  font-size: 12px;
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

.build-log-link,
.build-log-empty {
  margin-right: 12px;
  font-size: 14px;
}

.build-log-empty {
  color: #909399;
}

.dialog-tip {
  margin-bottom: 12px;
  color: #606266;
}
</style>
