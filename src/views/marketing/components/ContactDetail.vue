<template>
  <el-drawer v-model="visible" title="联系人画像" :size="drawerWidth">
    <div
      class="drawer-resize-handle"
      role="separator"
      aria-label="调整联系人抽屉宽度"
      aria-orientation="vertical"
      :aria-valuemin="minimumWidth"
      :aria-valuemax="viewportWidth"
      :aria-valuenow="drawerWidth"
      tabindex="0"
      title="拖动调整宽度，或使用左右方向键"
      @pointerdown="startResize"
      @pointermove="resizeDrawer"
      @pointerup="stopResize"
      @pointercancel="stopResize"
      @lostpointercapture="resizeStart = undefined"
      @keydown.left.prevent="preferredWidth = Math.min(viewportWidth, drawerWidth + 32)"
      @keydown.right.prevent="preferredWidth = Math.max(minimumWidth, drawerWidth - 32)"
    />
    <div v-loading="loading">
      <template v-if="detail">
        <div class="heading"><div><h2>{{ contact.displayName || contact.instagram || contact.email }}</h2><p>{{ contact.owner || '待分配负责人' }} · {{ collaborationStatuses[contact.status] || '未联系' }} · {{ currentRound }} · 已完成 {{ contact.completedCount || 0 }} 次合作</p></div><el-button @click="emit('edit', contact)">编辑联系人</el-button></div>
        <el-tabs v-model="tab">
          <el-tab-pane label="分群与营销邮件" name="campaigns">
            <el-tag v-for="segment in detail.segments" :key="segment.id">{{ segment.name }}</el-tag>
            <p v-if="!detail.segments?.length">暂无分群记录</p>
            <el-table :data="detail.mailHistory" empty-text="暂无营销邮件记录">
              <el-table-column prop="campaignName" label="活动"/><el-table-column label="结果"><template #default="{ row }">{{ row.delivered ? '已投递' : row.status === 'SUCCESS' ? '邮件服务已接受' : row.status }}</template></el-table-column>
            </el-table>
          </el-tab-pane>
          <el-tab-pane label="联系资料" name="profile">
            <el-descriptions :column="1" border>
              <el-descriptions-item label="联系邮箱">{{ contact.email }} <el-tag>{{ emailLabels[contact.emailStatus] }}</el-tag></el-descriptions-item>
              <el-descriptions-item label="性别">{{ genders[contact.gender] || '未知' }}</el-descriptions-item>
              <el-descriptions-item label="性别核验">{{ contact.genderConfirmation === 'confirmed' ? '已确认' : '未确认' }} <span v-if="contact.genderConfirmationAt"> · {{ contact.genderConfirmationEvidence }} · {{ contact.genderConfirmationActor }} · {{ date(contact.genderConfirmationAt) }}</span></el-descriptions-item>
              <el-descriptions-item label="Instagram 创作者核验">{{ contact.instagramCreatorConfirmation === 'confirmed' ? '已确认' : contact.instagramCreatorConfirmation === 'rejected' ? '已核实非博主' : '未确认' }} <span v-if="contact.instagramCreatorConfirmationAt"> · {{ contact.instagramCreatorConfirmationEvidence }} · {{ contact.instagramCreatorConfirmationActor }} · {{ date(contact.instagramCreatorConfirmationAt) }}</span></el-descriptions-item>
              <el-descriptions-item label="营销邮件许可">{{ contact.marketingPermission === 'granted' ? '已授权' : contact.marketingPermission === 'denied' ? '已拒绝' : '未知' }} <span v-if="contact.marketingPermissionAt"> · {{ contact.marketingPermissionEvidence }} · {{ contact.marketingPermissionActor }} · {{ date(contact.marketingPermissionAt) }}</span></el-descriptions-item>
              <el-descriptions-item label="职业">{{ contact.profession || '暂无' }}</el-descriptions-item>
              <el-descriptions-item label="Instagram"><a v-if="contact.instagram" :href="`https://www.instagram.com/${encodeURIComponent(contact.instagram)}/`" target="_blank" rel="noopener noreferrer">@{{ contact.instagram }}</a><span v-else>待补齐</span></el-descriptions-item>
              <el-descriptions-item label="粉丝数量 / 区间">{{ contact.followerCount == null ? '未知' : `${contact.followersApproximate ? '约 ' : ''}${contact.followerCount.toLocaleString()}` }} · {{ followerRanges[contact.followerRange] || '未知' }}</el-descriptions-item>
              <el-descriptions-item label="采集时间">{{ date(contact.observedAt) }}</el-descriptions-item>
              <el-descriptions-item label="帖子 / 关注数">{{ contact.postCount ?? '未知' }} / {{ contact.followingCount ?? '未知' }}</el-descriptions-item>
              <el-descriptions-item label="Garmin 使用">{{ contact.garminStatus === 'confirmed' ? '已确认使用' : '待确认' }} · {{ contact.watchModel || '型号待补齐' }}</el-descriptions-item>
              <el-descriptions-item label="下次跟进">{{ date(contact.nextFollowUpAt) }}</el-descriptions-item>
              <el-descriptions-item label="备注"><span class="prewrap">{{ contact.notes || '暂无' }}</span></el-descriptions-item>
            </el-descriptions>
            <h3>获取来源</h3>
            <el-table :data="detail.sources"><el-table-column prop="source" label="来源" /><el-table-column prop="sourceMethod" label="获取方式" /><el-table-column prop="sourceKeyword" label="关键词" /><el-table-column label="来源链接"><template #default="{ row }"><a v-if="safeLink(row.sourceUrl)" :href="safeLink(row.sourceUrl)" target="_blank" rel="noopener noreferrer">查看来源</a><span v-else>—</span></template></el-table-column><el-table-column label="记录时间" min-width="170"><template #default="{ row }">{{ date(row.createdAt) }}</template></el-table-column><el-table-column prop="actor" label="录入人" /></el-table>
            <h3>Wristo 账号与行为</h3>
            <template v-if="contact.userId"><p>已关联用户 {{ contact.userId }}</p><el-button v-if="detail.profileId" @click="emit('open-profile', detail.profileId)">查看账号、设备与消费画像</el-button><el-button :loading="saving" @click="unlink">解除关联</el-button></template>
            <template v-else><p>未关联 Wristo 账号，暂无关联设备和消费数据。</p><el-alert v-if="detail.accountCandidates.length" title="发现同邮箱账号，请核对是否属于本人；经纪人邮箱可能由多人共用。" type="info" :closable="false" /><div v-for="candidate in detail.accountCandidates" :key="candidate.id" class="candidate"><span>{{ candidate.nickname || '未命名用户' }} · {{ candidate.email }} · {{ candidate.id }}</span><el-button :loading="saving" @click="link(candidate.id)">确认关联</el-button></div><div class="candidate"><el-input v-model="manualUserId" placeholder="或输入核对后的 Wristo 用户 ID" /><el-button :disabled="!/^\d+$/.test(manualUserId)" :loading="saving" @click="link(manualUserId)">确认关联此 ID</el-button></div></template>
          </el-tab-pane>
          <el-tab-pane label="合作记录" name="collaborations">
            <div class="heading"><p>历史合作逐次保留，完成一次后可开始下一轮。</p><el-button type="primary" @click="editCollaboration()">新增一轮合作</el-button></div>
            <el-empty v-if="!detail.collaborations.length" description="暂无合作记录" />
            <article v-for="item in detail.collaborations" :key="item.id" class="collaboration"><div class="heading"><h3>{{ item.title }}</h3><div><el-tag type="info">{{ roundLabel(detail.collaborations.slice(detail.collaborations.indexOf(item) + 1).filter(previous => previous.status === 'completed').length + 1) }}</el-tag> <el-tag>{{ collaborationStatuses[item.status] }}</el-tag></div></div><p class="prewrap">{{ item.deliverables || '尚未填写约定内容' }}</p><a v-if="safeLink(item.deliveryUrl)" :href="safeLink(item.deliveryUrl)" target="_blank" rel="noopener noreferrer">查看交付内容</a><div class="heading"><span class="secondary">{{ date(item.createdAt) }}</span><el-button @click="editCollaboration(item)">更新合作</el-button></div></article>
          </el-tab-pane>
          <el-tab-pane label="跟进时间线" name="activities">
            <el-form label-position="top"><el-form-item label="跟进内容"><el-input v-model="activity.content" type="textarea" :rows="3" maxlength="5000" show-word-limit /></el-form-item><div class="two-columns"><el-form-item label="联系渠道"><el-select v-model="activity.channel"><el-option label="邮件" value="email" /><el-option label="Instagram" value="instagram" /><el-option label="其他 / 内部备注" value="note" /></el-select></el-form-item><el-form-item label="下次跟进时间"><el-date-picker v-model="activity.nextFollowUpAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" /></el-form-item></div><el-button type="primary" :loading="saving" :disabled="!activity.content.trim()" @click="addActivity">保存跟进</el-button></el-form>
            <el-timeline class="timeline"><el-timeline-item v-for="(item, index) in detail.activities" :key="index" :timestamp="`${date(item.createdAt)} · ${item.actor || '运营人员'} · ${channelLabels[item.channel] || item.channel || '资料更新'}`" placement="top"><p class="prewrap">{{ item.content }}</p></el-timeline-item></el-timeline>
          </el-tab-pane>
        </el-tabs>
      </template>
      <el-empty v-else-if="!loading" description="无法加载联系人资料" />
    </div>
    <el-dialog v-model="collaborationVisible" :title="collaboration.id ? '更新合作' : '新增一轮合作'" width="min(620px, 95vw)" append-to-body :close-on-click-modal="false">
      <el-form label-position="top"><el-form-item label="合作名称" required><el-input v-model="collaboration.title" maxlength="200" placeholder="例如：冬季表盘分享" /></el-form-item><el-form-item label="当前进展"><el-select v-model="collaboration.status"><el-option v-for="(label, value) in collaborationStatuses" :key="value" :label="label" :value="value" /></el-select></el-form-item><el-form-item label="合作表盘 / 活动与约定内容"><el-input v-model="collaboration.deliverables" type="textarea" :rows="4" maxlength="5000" /></el-form-item><el-form-item label="交付链接"><el-input v-model="collaboration.deliveryUrl" maxlength="1000" /></el-form-item></el-form>
      <template #footer><el-button :disabled="saving" @click="collaborationVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="saveCollaboration">保存合作</el-button></template>
    </el-dialog>
  </el-drawer>
</template>
<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { formatDateTime } from '@/utils/date'
import { contactApi, contactError, localDateInput, genders, followerRanges, collaborationStatuses, type ContactInput, type ContactDetail, type Collaboration } from '@/api/marketing-contact'
const emit = defineEmits<{ edit: [contact: ContactInput]; changed: []; 'open-profile': [id: string] }>()
const visible = ref(false), loading = ref(false), saving = ref(false), tab = ref('profile'), detail = ref<ContactDetail>()
const preferredWidth = ref(960)
const viewportWidth = ref(window.innerWidth)
const minimumWidth = computed(() => Math.min(480, viewportWidth.value))
const drawerWidth = computed(() => Math.min(viewportWidth.value, Math.max(minimumWidth.value, preferredWidth.value)))
let resizeStart: { pointerId: number; x: number; width: number } | undefined
function startResize(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  resizeStart = { pointerId: event.pointerId, x: event.clientX, width: drawerWidth.value }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function resizeDrawer(event: PointerEvent) {
  if (!resizeStart || event.pointerId !== resizeStart.pointerId) return
  preferredWidth.value = Math.min(viewportWidth.value, Math.max(minimumWidth.value, resizeStart.width + resizeStart.x - event.clientX))
}
function stopResize(event: PointerEvent) {
  if (!resizeStart || event.pointerId !== resizeStart.pointerId) return
  resizeStart = undefined
  const handle = event.currentTarget as HTMLElement
  if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId)
}
const updateViewportWidth = () => { viewportWidth.value = window.innerWidth }
onMounted(() => window.addEventListener('resize', updateViewportWidth))
onBeforeUnmount(() => window.removeEventListener('resize', updateViewportWidth))
const contact = computed(() => detail.value!.contact)
const currentId = ref(''), collaborationVisible = ref(false), manualUserId = ref('')
const roundLabel = (round: number) => round <= 1 ? '首次合作' : round === 2 ? '第二次合作' : '第三次及以上合作'
const currentRound = computed(() => {
  if (!detail.value?.collaborations.length) return '尚未开始合作'
  return roundLabel(contact.value.status === 'completed' ? Math.max(1, contact.value.completedCount) : (contact.value.completedCount || 0) + 1)
})
const activity = ref({ content: '', channel: 'email', nextFollowUpAt: null as string | null })
const collaboration = ref<Collaboration>({ title: '', status: 'not_contacted', deliverables: '', deliveryUrl: '' })
const emailLabels = { pending: '待核验', verified: '已人工核验', invalid: '无效' }
const channelLabels: Record<string, string> = { email: '邮件', instagram: 'Instagram', note: '备注' }
const date = (value?: string) => value ? formatDateTime(value) : '暂无'
const safeLink = (value?: string) => { try { const url = new URL(value || ''); return ['http:', 'https:'].includes(url.protocol) ? url.href : undefined } catch { return undefined } }
let requestVersion = 0
async function reload() {
  const version = ++requestVersion; loading.value = true
  try { const result = await contactApi.detail(currentId.value); if (version === requestVersion) { detail.value = result; activity.value.nextFollowUpAt = localDateInput(result.contact.nextFollowUpAt) || null } }
  catch (error) { if (version === requestVersion) { detail.value = undefined; ElMessage.error(contactError(error)) } }
  finally { if (version === requestVersion) loading.value = false }
}
async function open(id: string) { currentId.value = id; detail.value = undefined; tab.value = 'profile'; activity.value = { content: '', channel: 'email', nextFollowUpAt: null }; visible.value = true; await reload() }
async function mutate(action: () => Promise<unknown>) { saving.value = true; try { await action(); await reload(); emit('changed'); ElMessage.success('已保存'); return true } catch (error) { ElMessage.error(contactError(error)); return false } finally { saving.value = false } }
async function link(userId: string) { try { await ElMessageBox.confirm(`确认该联系人属于 Wristo 用户 ${userId}？关联后可查看该账号的设备和消费信息。`, '确认账号关联') } catch { return }; await mutate(() => contactApi.link(currentId.value, userId, contact.value.version)) }
async function unlink() { try { await ElMessageBox.confirm('解除联系人与 Wristo 账号的关联？联系人与合作历史将保留。', '解除关联') } catch { return }; await mutate(() => contactApi.link(currentId.value, null, contact.value.version)) }
async function addActivity() { if (await mutate(() => contactApi.activity(currentId.value, { ...activity.value, version: contact.value.version }))) activity.value.content = '' }
function editCollaboration(item?: Collaboration) { collaboration.value = item ? { ...item } : { title: '', status: 'not_contacted', deliverables: '', deliveryUrl: '' }; collaborationVisible.value = true }
async function saveCollaboration() { if (!collaboration.value.title.trim()) return ElMessage.warning('请填写合作名称'); if (await mutate(() => contactApi.collaboration(currentId.value, { ...collaboration.value, contactVersion: contact.value.version }))) collaborationVisible.value = false }
defineExpose({ open, reload, currentId })
</script>
<style scoped>
.drawer-resize-handle { position: absolute; inset: 0 auto 0 0; width: 8px; z-index: 10; cursor: ew-resize; touch-action: none; user-select: none; }
.drawer-resize-handle::after { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--el-border-color-light); transition: background-color .15s; }
.drawer-resize-handle:hover::after, .drawer-resize-handle:focus-visible::after { background: var(--el-color-primary); }
.drawer-resize-handle:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
.heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
h2 { margin: 0; font-size: 22px; } h3 { font-size: 16px; }
p, .secondary { color: var(--el-text-color-secondary); line-height: 1.7; }
.prewrap { white-space: pre-wrap; overflow-wrap: anywhere; }
.candidate { display: flex; gap: 12px; align-items: center; justify-content: space-between; margin-top: 16px; }
.collaboration { border: 1px solid var(--el-border-color); padding: 16px; border-radius: 8px; margin-bottom: 16px; }
.two-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }.timeline { margin-top: 30px; padding-left: 8px; }
a { color: var(--el-color-primary); }
@media (max-width: 600px) { .two-columns { grid-template-columns: 1fr; gap: 0; } .candidate { flex-wrap: wrap; } }
</style>
