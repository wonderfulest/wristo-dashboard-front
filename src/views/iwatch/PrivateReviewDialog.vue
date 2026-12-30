<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import QRCode from 'qrcode'
import { ElMessage } from 'element-plus'
import { reviewScreenshot, reviewHistory, type ReviewTask, createReview, createSharedReview, reviewQrLink, revokeReview, approveReview, reviewLink, type ReviewTicket, type Design, type Draft } from '@/api/iwatch'
const props = defineProps<{ design: Design; revision: number }>()
const emit = defineEmits<{ close: []; approved: [draft: Draft] }>()
const ticket = ref<ReviewTicket>(), qr = ref(''), link = ref(''), notes = ref(''), busy = ref(false), error = ref(''), revoked = ref(false), approved = ref(false)
const reviewer = ref('')
const shared = ref(true)
const consent = ref(false)
const history = ref<ReviewTask[]>([])
const outcomes: Record<string,string> = { passed: '通过', install_failed: '安装失败', display_failed: '显示异常', widget_failed: '组件异常', other: '其他问题' }
async function refresh() {
  try { history.value = await reviewHistory(props.design.id) }
  catch (e) { error.value = e instanceof Error ? e.message : String(e) }
}
function select(task: ReviewTask) {
  ticket.value = { ...task, token: '' }
  link.value = qr.value = notes.value = ''
  revoked.value = false
}
async function generate() {
  busy.value = true; error.value = ''
  try {
    ticket.value = shared.value ? await createSharedReview(props.revision, props.design.id) : await createReview(props.revision, props.design.id, Number(reviewer.value))
    notes.value = link.value = qr.value = ''
    await refresh()
    link.value = reviewLink(ticket.value.token)
    qr.value = await QRCode.toDataURL(reviewQrLink(ticket.value.token), { width: 280, margin: 4 })
    revoked.value = false
  } catch (e) { error.value = e instanceof Error ? e.message : String(e) }
  finally { busy.value = false }
}
async function revoke() {
  if (!ticket.value) return
  busy.value = true; error.value = ''
  try { await revokeReview(ticket.value.id); revoked.value = true; await refresh(); qr.value = ''; link.value = ''; ElMessage.success('验收链接已撤销') }
  catch (e) { error.value = e instanceof Error ? e.message : String(e) } finally { busy.value = false }
}
async function approve() {
  if (!ticket.value || !notes.value.trim() || busy.value || (props.design.studioUid && !consent.value)) return
  busy.value = true; error.value = ''
  try {
    const draft = await approveReview(ticket.value.id, props.revision, notes.value.trim(), consent.value)
    approved.value = true
    emit('approved', draft)
    ElMessage.success(props.design.studioUid ? '审核已通过，作者可在 Studio 发布该版本' : '已记录验收通过，尚未上架')
  }
  catch (e) { error.value = e instanceof Error ? e.message : String(e) } finally { busy.value = false }
}
async function copy() { try { await navigator.clipboard.writeText(link.value); ElMessage.success('私密链接已复制') } catch { ElMessage.warning('请手动复制下方链接') } }
const screenshot = ref('')
let active = true
function clearScreenshot() {
  if (screenshot.value) URL.revokeObjectURL(screenshot.value)
  screenshot.value = ''
}
async function viewScreenshot(id: string) {
  try {
    const blob = await reviewScreenshot(id)
    if (!active) return
    clearScreenshot()
    screenshot.value = URL.createObjectURL(blob)
  } catch { ElMessage.error('截图加载失败') }
}
onUnmounted(() => { active = false; clearScreenshot() })
onMounted(refresh)
</script>
<template>
  <el-dialog :model-value="true" title="手机验收" width="min(620px, 94vw)" :close-on-click-modal="false" :show-close="!busy" :close-on-press-escape="!busy" @close="emit('close')">
    <div v-loading="busy">
      <h3>{{ design.name }}</h3>
      <p v-if="design.studioUid">Studio v{{ design.studioVersion }} · {{ design.cms.accessPolicy === 'pro' ? 'Wristo Premium' : '免费' }}。本次只审核此版本，审核通过后由作者在 Studio 发布。</p>
      <el-alert v-if="error" :title="error" type="error" :closable="false" />
      <el-radio-group v-model="shared" :disabled="busy">
        <el-radio-button :value="true">扫码验收</el-radio-button>
        <el-radio-button :value="false">指定用户</el-radio-button>
      </el-radio-group>
      <p v-if="shared">登录 Wristo 后，在 Apple Watch → Watch Studio → Wristo 账号 → 扫码验收中打开。有效期 7 天，重新生成后原共享码失效。请仅分享给验收人员。</p>
      <template v-else>
        <p>仅指定账号可扫码或在账号页打开任务。有效期 7 天，重新分配只替换该用户的同款任务。</p>
        <el-input v-model.trim="reviewer" placeholder="Wristo 用户 ID" aria-label="受邀用户 ID" />
      </template>
      <p><el-button type="primary" :disabled="busy || approved || (!shared && (!/^[1-9][0-9]*$/.test(reviewer) || !Number.isSafeInteger(Number(reviewer))))" @click="generate">{{ shared ? '生成验收二维码' : '分配任务并生成二维码' }}</el-button>
      <el-button :disabled="busy" @click="refresh">刷新反馈</el-button></p>
      <img style="display:block;margin:auto;max-width:100%;height:auto" v-if="qr" :src="qr" width="280" height="280" alt="手机验收二维码" />
      <template v-if="ticket"><p>{{ history.find(t => t.id === ticket?.id)?.reviewerId ? '指定用户验收' : '扫码验收' }} · 草稿版本 {{ ticket.revision }} · 到期 {{ new Date(ticket.expiresAt).toLocaleString() }}</p><p class="hash">内容版本 {{ ticket.contentSHA256 }}</p></template>
      <el-input v-if="link" :model-value="link" readonly aria-label="私密验收链接" />
      <p><el-button v-if="link" @click="copy">复制链接</el-button><el-button v-if="ticket && !revoked" :disabled="busy" @click="revoke">撤销链接</el-button></p>
      <section v-for="task in history" :key="task.id">
        <strong>{{ task.reviewerId ? '用户 ' + task.reviewerId : '扫码验收' }} · 版本 {{ task.revision }} · {{ task.active ? '有效' : '已结束' }}</strong>
        <el-button v-if="task.active && !approved" link type="primary" :disabled="busy" @click="select(task)">选择此任务</el-button>
        <p class="hash">{{ task.contentSHA256 }} · {{ new Date(task.expiresAt).toLocaleString() }} 到期</p>
        <p v-if="!task.reports.length">暂无反馈</p>
        <p v-for="(report,index) in task.reports" :key="index">用户 {{ report.reviewerId }} · {{ new Date(report.submittedAt).toLocaleString() }} · {{ report.device }} · watchOS {{ report.watchOS }} · {{ outcomes[report.outcome] }}<br>{{ report.notes }}
          <el-button v-if="report.hasScreenshot" link type="primary" @click="viewScreenshot(report.id)">查看真机截图</el-button>
        </p>
      </section>
      <el-dialog append-to-body title="真机截图" width="min(500px,90vw)" :model-value="!!screenshot" @close="clearScreenshot">
        <img v-if="screenshot" :src="screenshot" alt="验收截图" style="max-width:100%;max-height:65vh" />
      </el-dialog>
      <el-alert v-if="approved" :title="design.studioUid ? '审核通过。作者可在 Studio 的「我的设计」中发布此版本。' : '已记录验收通过。关闭后可将款式纳入发布。'" type="success" :closable="false" />
      <template v-else-if="ticket && !revoked">
        <p>在手表核对布局、图片、组件和常亮效果后，填写设备型号、系统版本、日期与实际结果。</p>
        <el-input v-model="notes" type="textarea" :rows="3" maxlength="2000" placeholder="例如：iPhone / Apple Watch 型号、iOS / watchOS 版本、验收日期、结果" />
        <el-checkbox v-if="design.studioUid" v-model="consent" :disabled="busy">已完成配对真机验收，确认素材可商用及分发</el-checkbox>
        <p><el-button type="primary" :disabled="busy || !notes.trim() || (!!design.studioUid && !consent)" @click="approve">
          {{ design.studioUid ? '审核通过，交由 Studio 发布' : '记录验收通过（不上架）' }}
        </el-button></p>
      </template>
    </div>
  </el-dialog>
</template>
<style scoped>section {border-top:1px solid #ddd;padding:12px 0;overflow-wrap:anywhere;}p { line-height:1.7; color:#64746b; }.hash { font-size:12px; overflow-wrap:anywhere; }img { display:block; margin:12px auto; }</style>
