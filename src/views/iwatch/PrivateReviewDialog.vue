<script setup lang="ts">
import { ref, onMounted } from 'vue'
import QRCode from 'qrcode'
import { ElMessage } from 'element-plus'
import { createReview, revokeReview, approveReview, iwatchBaseURL, type ReviewTicket, type Design, type Draft } from '@/api/iwatch'
const props = defineProps<{ design: Design; revision: number }>()
const emit = defineEmits<{ close: []; approved: [draft: Draft] }>()
const ticket = ref<ReviewTicket>(), qr = ref(''), link = ref(''), notes = ref(''), busy = ref(false), error = ref(''), revoked = ref(false), approved = ref(false)
async function generate() {
  busy.value = true; error.value = ''
  try {
    ticket.value = await createReview(props.revision, props.design.id)
    link.value = `${iwatchBaseURL}/iwatch/review#token=${ticket.value.token}`
    qr.value = await QRCode.toDataURL(link.value, { width: 280, margin: 2 })
    revoked.value = false
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { busy.value = false }
}
async function revoke() {
  if (!ticket.value) return
  busy.value = true; error.value = ''
  try { await revokeReview(ticket.value.id); revoked.value = true; qr.value = ''; link.value = ''; ElMessage.success('验收链接已撤销') }
  catch (e) { error.value = e instanceof Error ? e.message : String(e) } finally { busy.value = false }
}
async function approve() {
  if (!ticket.value || !notes.value.trim()) return
  busy.value = true; error.value = ''
  try { const draft = await approveReview(ticket.value.id, props.revision, notes.value.trim()); approved.value = true; emit('approved', draft); ElMessage.success('已记录验收通过，尚未上架') }
  catch (e) { error.value = e instanceof Error ? e.message : String(e) } finally { busy.value = false }
}
async function copy() { try { await navigator.clipboard.writeText(link.value); ElMessage.success('私密链接已复制') } catch { ElMessage.warning('请手动复制下方链接') } }
onMounted(generate)
</script>
<template>
  <el-dialog :model-value="true" title="手机私密验收" width="min(620px, 94vw)" :close-on-click-modal="false" :show-close="!busy" :close-on-press-escape="!busy" @close="emit('close')">
    <div v-loading="busy">
      <h3>{{ design.name }}</h3>
      <el-alert v-if="error" :title="error" type="error" :closable="false" />
      <p>用已安装 Wristo Faces 测试版的 iPhone 扫码。链接有效期 7 天，仅供验收，请勿转发；普通商城不会展示此内容。重新生成会撤销该款之前的链接。</p>
      <img v-if="qr" :src="qr" width="280" height="280" alt="手机私密验收二维码" />
      <template v-if="ticket"><p>草稿版本 {{ ticket.revision }} · 到期 {{ new Date(ticket.expiresAt).toLocaleString() }}</p><p class="hash">内容版本 {{ ticket.contentSHA256 }}</p></template>
      <el-input v-if="link" :model-value="link" readonly aria-label="私密验收链接" />
      <p><el-button v-if="link" @click="copy">复制链接</el-button><el-button v-if="ticket && !revoked" :disabled="busy" @click="revoke">撤销链接</el-button><el-button v-if="!ticket || revoked" :disabled="busy" @click="generate">重新生成</el-button></p>
      <el-alert v-if="approved" title="已记录验收通过。关闭后可将款式纳入发布，再检查并发布到 App。" type="success" :closable="false" />
      <template v-else><p>在手表核对布局、图片、组件和常亮效果后，填写设备型号、系统版本、日期与实际结果。</p><el-input v-model="notes" type="textarea" :rows="3" maxlength="2000" placeholder="例如：iPhone / Apple Watch 型号、iOS / watchOS 版本、验收日期、结果" /><p><el-button type="primary" :disabled="busy || !ticket || revoked || !notes.trim()" @click="approve">记录验收通过（不上架）</el-button></p></template>
    </div>
  </el-dialog>
</template>
<style scoped>p { line-height:1.7; color:#64746b; }.hash { font-size:12px; overflow-wrap:anywhere; }img { display:block; margin:12px auto; }</style>
