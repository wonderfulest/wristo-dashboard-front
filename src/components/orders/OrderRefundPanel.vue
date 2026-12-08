<template>
  <section class="refund-panel">
    <el-divider content-position="left">退款</el-divider>
    <el-alert v-if="!isPaddle" title="此入口仅支持 Paddle 订单；Apple 内购退款需通过 Apple 处理。" type="info" :closable="false" />
    <template v-else>
      <el-alert v-if="error" :title="error" type="error" :closable="false" />
      <el-descriptions v-if="state" :column="1" size="small" border>
        <el-descriptions-item label="退款状态">{{ statusLabel }}</el-descriptions-item>
        <el-descriptions-item label="整笔交易含税金额">{{ amountLabel }}</el-descriptions-item>
        <el-descriptions-item v-if="state.adjustmentId" label="退款单号">{{ state.adjustmentId }}</el-descriptions-item>
        <el-descriptions-item v-if="state.reason" label="退款原因">{{ state.reason }}</el-descriptions-item>
      </el-descriptions>
      <p>全额退款覆盖同一交易的全部商品。Paddle 批准后撤销该交易的权益；其他交易的权益保留。</p>
      <el-input v-if="state?.canRefund && !error" v-model="reason" type="textarea" :rows="2" maxlength="500" show-word-limit placeholder="填写退款原因，例如重复购买" :disabled="busy" />
      <div class="refund-actions">
        <el-button :loading="loading" :disabled="busy" @click="load">刷新退款状态</el-button>
        <el-button v-if="state?.canRefund && !error" type="danger" :loading="busy" :disabled="loading || !reason.trim()" @click="submit">全额退款</el-button>
        <el-button v-if="state?.status === 'approved' && !state.synced" :loading="busy" :disabled="loading" @click="sync">同步已批准退款</el-button>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { formatRefundAmount } from './refundAmount.mjs'
import { ElMessageBox } from 'element-plus'
import { getPaddleRefundStatus, submitPaddleRefund, syncPaddleRefund, type PaddleRefundStatus } from '@/api/refund'
const props = defineProps<{ orderId: number; email: string; transactionId: string; paymentMethod: string }>()
const emit = defineEmits<{ updated: [] }>()
const state = ref<PaddleRefundStatus | null>(null)
const reason = ref('')
const error = ref('')
const loading = ref(false)
const busy = ref(false)
const isPaddle = computed(() => /^txn_[a-z0-9]{26}$/.test(props.transactionId || '') && props.paymentMethod?.toLowerCase() !== 'apple')
const amountLabel = computed(() => state.value ? formatRefundAmount(state.value.amount, state.value.currency) : '—')
const statusLabel = computed(() => {
  if (!state.value) return ''
  if (state.value.status === 'approved') return state.value.synced ? '已批准退款，订单已同步（到账以支付渠道为准）' : '已批准退款，订单待同步'
  return ({ none: '尚未申请', pending_approval: '处理中，等待 Paddle 审核', rejected: '退款申请被拒绝', reversed: '退款已撤回', partial: '已有部分退款，请到 Paddle 核对', unknown: '状态未确认，请到 Paddle 核对' } as Record<string, string>)[state.value.status] || '状态未确认'
})
async function load() {
  if (!isPaddle.value) return
  loading.value = true
  error.value = ''
  try {
    const res = await getPaddleRefundStatus(props.orderId)
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '退款状态查询失败')
    state.value = res.data
  } catch (e) { error.value = e instanceof Error ? e.message : '退款状态查询失败，请重试' }
  finally { loading.value = false }
}
async function sync() {
  busy.value = true
  error.value = ''
  try {
    const res = await syncPaddleRefund(props.orderId)
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '订单同步失败')
    state.value = res.data
    emit('updated')
  } catch (e) { error.value = e instanceof Error ? e.message : '订单同步失败，请重试' }
  finally { busy.value = false }
}
async function submit() {
  if (busy.value || loading.value || !state.value?.canRefund || !reason.value.trim()) return
  busy.value = true
  const confirmed = state.value
  try {
    await ElMessageBox.confirm(`确认向 ${props.email} 原路退回 ${amountLabel.value}？交易 ${props.transactionId} 共关联 ${confirmed.orderCount} 条订单，批准后将撤销这些订单的权益。`, '确认全额退款', { type: 'warning', confirmButtonText: '确认发起退款', cancelButtonText: '取消', closeOnClickModal: false })
  } catch { busy.value = false; return }
  error.value = ''
  try {
    const res = await submitPaddleRefund({ orderId: props.orderId, reason: reason.value.trim(), expectedAmount: confirmed.amount, expectedCurrency: confirmed.currency })
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '退款申请未确认')
    state.value = res.data
    if (res.data.status === 'approved' && !res.data.synced) await sync()
    emit('updated')
  } catch (e) {
    // An HTTP timeout does not prove the payment provider rejected the request.
    state.value = null
    error.value = `${e instanceof Error ? e.message : '退款申请结果未确认'}。请先刷新退款状态再操作。`
  } finally { busy.value = false }
}
onMounted(load)
</script>

<style scoped>
.refund-panel p { color: #606266; font-size: 13px; line-height: 1.6; }
.refund-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
</style>
