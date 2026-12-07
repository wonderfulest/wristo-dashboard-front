<template>
  <div class="transfer-page">
    <h2>Apple 购买人工迁移</h2>
    <p>先核验购买凭证及账号归属。迁移仅转移这笔购买的权益，原账号其他购买不受影响。</p>
    <el-form label-width="130px" :disabled="busy" @submit.prevent="lookup">
      <el-form-item label="Apple 环境">
        <el-select v-model="form.environment"><el-option label="正式购买" value="PRODUCTION" /><el-option label="沙盒测试" value="SANDBOX" /></el-select>
      </el-form-item>
      <el-form-item label="原始交易号" required><el-input v-model.trim="form.original" maxlength="128" placeholder="Apple originalTransactionId" /></el-form-item>
      <el-form-item label="目标用户 ID" required><el-input-number v-model="form.target" :min="1" :precision="0" :controls="false" /></el-form-item>
      <el-form-item><el-button type="primary" :loading="busy" @click="lookup">查询购买与账号</el-button></el-form-item>
    </el-form>

    <template v-if="preview">
      <el-descriptions title="核对迁移信息" :column="1" border>
        <el-descriptions-item label="商品">{{ preview.purchase.productId }}</el-descriptions-item>
        <el-descriptions-item label="原始交易号">{{ preview.purchase.originalTransactionId }}</el-descriptions-item>
        <el-descriptions-item label="当前账号">{{ preview.source.email }}（#{{ preview.source.id }}）</el-descriptions-item>
        <el-descriptions-item label="目标账号">{{ preview.destination.email }}（#{{ preview.destination.id }}）</el-descriptions-item>
        <el-descriptions-item label="本地购买状态">{{ statusLabel(preview.purchase.status) }} · 执行时会向 Apple 核验当前状态，已退款或失效的购买不能迁移</el-descriptions-item>
      </el-descriptions>
      <el-form class="review-form" label-width="130px" :disabled="busy || !!pending" @submit.prevent>
        <el-form-item label="核验记录 / 工单" required><el-input v-model.trim="review.evidence" type="textarea" maxlength="1000" show-word-limit placeholder="填写工单编号或受控凭证记录引用，以及已核验的账号归属。不要填写密码、验证码或完整银行卡信息。" /></el-form-item>
        <el-form-item label="迁移原因" required><el-input v-model.trim="review.reason" type="textarea" maxlength="1000" show-word-limit /></el-form-item>
        <el-form-item><el-checkbox v-model="review.verified">已核验购买凭证、原账号和目标账号归属，确认允许迁移</el-checkbox></el-form-item>
      </el-form>
      <el-alert v-if="pending" title="上次请求尚未确认结果，可重试同一请求；后台会避免重复迁移。" type="warning" :closable="false" />
      <el-button type="danger" :disabled="!canTransfer" :loading="busy" @click="execute">{{ pending ? '重试并确认迁移结果' : '核验完成，执行迁移' }}</el-button>
      <h3>迁移记录（最近 100 条）</h3>
      <el-table :data="preview.history" border empty-text="暂无迁移记录">
        <el-table-column prop="createdAt" label="时间" min-width="170" />
        <el-table-column label="原账号 → 目标账号" min-width="260"><template #default="{ row }">{{ row.fromEmail }} (#{{ row.fromUserId }}) → {{ row.toEmail }} (#{{ row.toUserId }})</template></el-table-column>
        <el-table-column prop="operatorId" label="操作人 ID" width="100" />
        <el-table-column prop="verificationReference" label="核验记录" min-width="180" />
        <el-table-column prop="reason" label="原因" min-width="180" />
        <el-table-column prop="requestId" label="请求编号" min-width="260" />
      </el-table>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { previewAppleTransfer, transferApplePurchase, type TransferPreview, type TransferRequest } from '@/api/appleTransfers'

const statusLabels: Record<number, string> = { 0: '待同步', 1: '有效', 2: '已过期', 3: '扣款重试中', 4: '宽限期', 5: '已撤销' }
const statusLabel = (status: number) => statusLabels[status] ?? '未知状态'
const form = reactive({ environment: 'PRODUCTION', original: '', target: undefined as number | undefined })
const review = reactive({ evidence: '', reason: '', verified: false })
const preview = ref<TransferPreview>()
const pending = ref<TransferRequest>()
const busy = ref(false)
watch(() => [form.environment, form.original, form.target], () => {
  preview.value = undefined
  pending.value = undefined
  review.verified = false
  review.evidence = ''
  review.reason = ''
})
const canTransfer = computed(() => !busy.value && !!preview.value && (pending.value || (
  preview.value.source.id !== preview.value.destination.id && review.verified && review.evidence && review.reason
)))
async function lookup() {
  if (busy.value) return
  if (!form.original || !form.target) { ElMessage.warning('请填写原始交易号和目标用户 ID'); return }
  busy.value = true
  preview.value = undefined
  pending.value = undefined
  review.verified = false
  try { preview.value = (await previewAppleTransfer(form.environment, form.original, form.target)).data }
  catch { /* Shared API client displays the error. */ }
  finally { busy.value = false }
}
async function execute() {
  const selected = preview.value
  if (!selected || !canTransfer.value) return
  busy.value = true
  try {
    if (!pending.value) {
      await ElMessageBox.confirm(`将 ${selected.source.email} (#${selected.source.id}) 的这笔购买转至 ${selected.destination.email} (#${selected.destination.id})。原账号由此笔购买获得的权益将移除。`, '确认人工迁移', { type: 'warning', confirmButtonText: '确认迁移', cancelButtonText: '取消' })
      pending.value = { requestId: crypto.randomUUID(), environment: selected.purchase.environment,
        originalTransactionId: selected.purchase.originalTransactionId, fromUserId: selected.source.id,
        toUserId: selected.destination.id, expectedRevision: selected.purchase.transferRevision,
        reason: review.reason, verificationReference: review.evidence, ownershipVerified: review.verified }
    }
    await transferApplePurchase(pending.value)
    pending.value = undefined
    review.verified = false
    ElMessage.success('迁移已完成，审计记录已保存')
    preview.value = undefined
    preview.value = (await previewAppleTransfer(selected.purchase.environment, selected.purchase.originalTransactionId, selected.destination.id)).data
  } catch { /* Cancel leaves no request; failed requests retain their idempotency key. */ }
  finally { busy.value = false }
}
</script>

<style scoped>
.transfer-page { padding: 24px; max-width: 1200px; }
.transfer-page > p { color: #606266; margin-bottom: 24px; }
.review-form { margin-top: 24px; }
.el-alert { margin-bottom: 16px; }
h3 { margin-top: 32px; }
</style>
