<template>
  <div class="wizard" v-loading="loading">
    <header>
      <el-button @click="router.push('/marketing/campaigns')"
        >返回工作区</el-button
      >
      <h1>{{ route.params.id || id ? '编辑邮件活动' : '新建邮件活动' }}</h1>
      <span v-if="ready">{{ dirty ? '有未保存修改' : id ? '草稿已保存' : '尚未保存' }}</span
      ><el-button
        v-if="ready"
        :loading="saving"
        :disabled="locked || loading || busy"
        @click="save"
        >保存草稿</el-button
      >
    </header>
    <el-alert v-if="loadError" :title="loadError" type="error" :closable="false">
      <el-button link @click="loadCampaign">重新加载活动</el-button>
    </el-alert>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-alert
      v-if="locked"
      title="活动正在运行，请先在工作区暂停，再编辑内容和排期。"
      type="warning"
      :closable="false"
    />
    <el-steps v-if="ready" :active="step" finish-status="success" simple
      ><el-step v-for="title in steps" :key="title" :title="title"
    /></el-steps>
    <el-form
      v-if="ready && !locked"
      label-position="top"
      :disabled="saving || busy || loading"
      @submit.prevent
    >
      <section v-if="step === 0" class="narrow">
        <h2>这封邮件的目标是什么？</h2>
        <el-form-item label="活动类型" required>
          <el-radio-group :model-value="campaignType(form.variables)" @change="selectType">
            <el-radio-button v-for="(label,key) in campaignTypes" :key="key" :value="key">{{ label }}</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <p v-if="campaignType(form.variables) === 'CREATOR_INVITATION'">仅限外部联系人单次邀约。批准仅对当前版本和名单生效，退订、拒联和频控仍有效。</p>
        <el-form-item label="活动名称" required
          ><el-input
            v-model="form.name"
            maxlength="120"
            placeholder="例如：十二月新品推荐" /></el-form-item
        ><el-form-item label="内部备注"
          ><el-input
            v-model="form.description"
            maxlength="2000"
            type="textarea"
            :rows="4"
            placeholder="仅供团队查看，不会出现在邮件里"
        /></el-form-item>
        <p>任何一步都可以保存草稿，稍后继续。</p>
      </section>
      <section v-if="step === 1" class="email-layout">
        <div>
          <h2>编辑邮件</h2>
          <el-form-item label="邮件主题" required
            ><el-input
              v-model="form.subject"
              maxlength="200"
              placeholder="收件人看到的主题" /></el-form-item
          ><el-form-item label="推荐应用"
            ><AppSearchSelect v-model="form.productIds" multiple width="100%"
          /></el-form-item>
          <p>直接编辑本次活动的邮件内容，发件人为 noreply@wristo.io。</p>
          <el-form-item label="邮件变量（JSON 对象）"
            ><el-input
              v-model="form.variables"
              type="textarea"
              :rows="4" /></el-form-item
          ><el-form-item label="邮件 HTML" required
            ><el-input
              v-model="form.contentHtml"
              type="textarea"
              :rows="18"
              placeholder="编辑邮件 HTML，右侧自动预览" /></el-form-item
          ><el-button @click="testVisible = true">发送测试邮件…</el-button>
        </div>
        <WorkflowMailPreview :payload="form" />
      </section>
      <section v-if="step === 2" class="narrow">
        <h2>选择收件人</h2>
        <p v-if="isInvitation">保存草稿后可查看名单。请在确认启动页批准本次邀约，批准不会发送邮件。</p>
        <el-button @click="segmentEditorVisible = true">新建客群</el-button>
        <el-form-item label="目标分群" required
          ><el-select
            v-model="form.segmentId"
            filterable
            :loading="optionsLoading"
            style="width: 100%"
            placeholder="选择启用的分群"
            ><el-option
              v-for="s in segments"
              :key="s.id"
              :label="`${s.name}（当前 ${s.userCount ?? 0} 人）`"
              :value="s.id"
              :disabled="s.status !== 1" /></el-select></el-form-item
        ><el-button
          :disabled="!form.segmentId"
          :loading="audienceLoading"
          @click="loadAudience"
          >刷新人数</el-button
        ><el-alert
          v-if="audienceError"
          :title="audienceError"
          type="error"
          :closable="false"
        /><el-descriptions v-if="audience" :column="2" border
          ><el-descriptions-item label="分群人数">{{
            audience.total
          }}</el-descriptions-item
          ><el-descriptions-item label="可发送邮箱">{{
            audience.valid
          }}</el-descriptions-item
          ><el-descriptions-item label="其他排除">{{
            audience.invalid
          }}</el-descriptions-item
          ><el-descriptions-item label="重复邮箱">{{
            audience.duplicates
          }}</el-descriptions-item></el-descriptions
        >
        <p>
          确认步骤会重新计算当前分群中的可发送邮箱并去重。所有发送方式均使用确认时的收件人名单。实际投递还受额度和发送状态影响。
        </p>
        <p v-for="(count, reason) in audience?.exclusions" :key="reason">{{ exclusionLabels[reason] || reason }} · {{ count }}</p>
        <router-link target="_blank" to="/marketing/segments"
          >管理分群资源 ↗</router-link
        >
      </section>
      <section v-if="step === 3" class="narrow">
        <h2>安排发送时间</h2>
        <el-form-item label="发送方式"
          ><el-radio-group v-model="form.mode" @change="form.dayOfPeriod = 1"
            ><el-radio-button value="IMMEDIATE">立即</el-radio-button
            ><el-radio-button value="ONCE">定时一次</el-radio-button
            ><el-radio-button v-if="!isInvitation" value="WEEKLY">每周</el-radio-button
            ><el-radio-button v-if="!isInvitation" value="MONTHLY"
              >每月</el-radio-button
            ></el-radio-group
          ></el-form-item
        ><el-alert
          v-if="form.mode === 'IMMEDIATE'"
          title="仅在最后一步确认后才会启动发送。"
          type="info"
          :closable="false"
        />
        <el-form-item
          v-if="form.mode === 'ONCE'"
          :label="`发送日期时间（浏览器时区：${browserZone}）`"
          required
          ><el-date-picker
            v-model="onceDate"
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            placeholder="选择未来的时间"
            style="width: 100%"
          /><small
            >按分钟排期，保存为 UTC 时间；最终以确认步骤显示的排期为准。</small
          ></el-form-item
        >
        <template v-if="form.mode === 'WEEKLY' || form.mode === 'MONTHLY'"
          ><el-form-item :label="form.mode === 'WEEKLY' ? '星期' : '每月日期'"
            ><el-select v-if="form.mode === 'WEEKLY'" v-model="form.dayOfPeriod"
              ><el-option
                v-for="(day, i) in weekdays"
                :key="day"
                :label="day"
                :value="i + 1" /></el-select
            ><el-input-number
              v-else
              v-model="form.dayOfPeriod"
              :min="1"
              :max="28" /></el-form-item
          ><el-form-item label="时间"
            ><el-time-picker
              v-model="form.sendTime"
              format="HH:mm"
              value-format="HH:mm"
              :clearable="false" /></el-form-item
          ><el-form-item label="时区"
            ><el-select
              v-model="form.timeZone"
              filterable
              allow-create
              default-first-option
              ><el-option
                v-for="zone in zones"
                :key="zone"
                :value="zone"
                :label="zone" /></el-select></el-form-item
          ><small>周期发送每期沿用本次确认的收件人名单。</small></template
        >
      </section>
      <section v-if="step === 4">
        <h2>确认并启动</h2>
        <p v-if="isInvitation && roster?.approved">本版本邀约名单已批准，共 {{ roster.count }} 人。实际投递以检查结果为准。</p>
        <el-button v-if="isInvitation && !roster?.approved" :loading="busy" :disabled="checking" @click="approveRoster">批准本次邀约名单</el-button>
        <el-button :loading="checking" @click="check">重新检查</el-button
        ><el-alert
          v-if="!confirmation"
          title="请完成检查后确认。任何修改都会使原检查失效。"
          type="info"
          :closable="false"
        /><template v-if="confirmation"
          ><div class="confirmation-grid">
            <div>
              <h3>{{ form.name }}</h3>
              <el-descriptions :column="1" border
                ><el-descriptions-item label="发送方式">{{
                  scheduleSummary
                }}</el-descriptions-item
                ><el-descriptions-item label="下一次发送">{{
                  confirmation.nextRunAt
                    ? new Date(confirmation.nextRunAt).toLocaleString('zh-CN', {
                        timeZone: form.timeZone,
                      }) +
                      ' · ' +
                      form.timeZone
                    : '确认后立即进入发送队列'
                }}</el-descriptions-item
                ><el-descriptions-item label="当前分群成员">{{
                  confirmation.audience.total
                }}</el-descriptions-item
                ><el-descriptions-item label="其他排除 / 重复邮箱"
                  >{{ confirmation.audience.invalid }} /
                  {{ confirmation.audience.duplicates }}</el-descriptions-item
                ><el-descriptions-item label="当前有效收件人">{{
                  confirmation.audience.valid
                }}</el-descriptions-item></el-descriptions
              >
              <p v-for="(count, reason) in confirmation.audience.exclusions" :key="reason">{{ exclusionLabels[reason] || reason }} · {{ count }}</p>
              <p>
                人数计算于
                {{
                  new Date(confirmation.audience.calculatedAt).toLocaleString()
                }}。周期及单次发送均使用本次确认的收件人名单。实际投递仍受额度与发送状态影响。
              </p>
              <el-checkbox v-model="accepted"
                >我已检查邮件、收件人及发送时间，同意启动发送。</el-checkbox
              >
            </div>
            <div>
              <h3>{{ confirmation.mail.subject }}</h3>
              <p>发件人：{{ confirmation.mail.fromEmail }}</p>
              <iframe
                title="最终邮件快照"
                sandbox=""
                referrerpolicy="no-referrer"
                :srcdoc="confirmation.mail.html"
              />
            </div></div
        ></template>
      </section>
    </el-form>
    <el-alert
      v-if="optionsError"
      :title="optionsError"
      type="error"
      :closable="false"
      ><el-button link @click="loadOptions">重新加载资源</el-button></el-alert
    >
    <footer v-if="ready && !locked">
      <el-button :disabled="step === 0 || saving || busy" @click="step--"
        >上一步</el-button
      ><span>{{ step + 1 }} / 5</span
      ><el-button
        v-if="step < 4"
        type="primary"
        :disabled="saving || busy || loading"
        @click="next"
        >{{ step === 3 ? '检查并确认' : '下一步' }}</el-button
      ><el-button
        v-else
        type="primary"
        :loading="busy"
        :disabled="!confirmation || !accepted || saving || checking"
        @click="activate"
        >{{
          form.mode === 'IMMEDIATE' ? '确认并启动发送' : '确认并启用计划'
        }}</el-button
      >
    </footer>
    <SegmentEditorDialog
      v-if="segmentEditorVisible"
      v-model:visible="segmentEditorVisible"
      :is-edit="false"
      :initial="null"
      :pending="segmentSaving"
      @submit="saveInlineSegment"
    />
    <el-dialog
      v-model="testVisible"
      @closed="testEmail = ''"
      :close-on-press-escape="!testing"
      title="发送一封真实测试邮件"
      width="480px"
      :close-on-click-modal="!testing"
      :show-close="!testing"
      ><p>仅发送一封当前内容的预览。已退订或被抑制的邮箱无法接收。</p>
      <el-input v-model.trim="testEmail" type="email" aria-label="测试邮箱" maxlength="254"
        placeholder="输入一个测试邮箱，留空则发给当前账号" :disabled="testing" clearable />
      <template #footer
        ><el-button :disabled="testing" @click="testVisible = false"
          >取消</el-button
        ><el-button type="primary" :loading="testing" @click="sendTest"
          >确认发送测试邮件</el-button
        ></template
      ></el-dialog
    >
  </div>
</template>
<script setup lang="ts">
import { exclusionLabels } from '@/utils/marketingLabels'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  hydrateWorkflowPayload,
  workflowAudience,
  invitationRoster,
  approveInvitation,
  invitationPreflight,
  type InvitationRoster,
  newWorkflowPayload,
  saveWorkflow,
  getWorkflow,
  preflightWorkflow,
  activateWorkflow,
  testWorkflow,
  unwrap,
  failure,
  type WorkflowPreflight,
  type WorkflowPayload,
} from '@/api/marketing-workflow'
import {
  createSegment,
  listSegments,
  type SegmentCreateDTO,
  type SegmentVO,
} from '@/api/segment'
import { preflightPayload, campaignTypes, campaignType, changeCampaignType, type CampaignType, validateMail, scheduledInstant } from '@/utils/marketingWorkflow'
import AppSearchSelect from '@/components/common/AppSearchSelect.vue'
import SegmentEditorDialog from './components/SegmentEditorDialog.vue'
import WorkflowMailPreview from './components/WorkflowMailPreview.vue'
function selectType(type: CampaignType) {
  try {
    form.variables = changeCampaignType(form.variables, type)
    if (type === 'CREATOR_INVITATION' && ['WEEKLY','MONTHLY'].includes(form.mode)) form.mode = 'IMMEDIATE'
  } catch {
    ElMessage.error('请先在邮件编辑页修正邮件变量')
  }
}
const route = useRoute(),
  router = useRouter(),
  form = reactive(newWorkflowPayload()),
  id = ref<number>(),
  revision = ref<number>(),
  step = ref(0)
const loading = ref(false),
  saving = ref(false),
  busy = ref(false),
  loadError = ref(''),
  ready = computed(() => !route.params.id || (!loading.value && !loadError.value && id.value === Number(route.params.id))),
  locked = ref(false),
  error = ref(''),
  checking = ref(false)
const segments = ref<SegmentVO[]>([]),
  optionsLoading = ref(false),
  optionsError = ref('')
const segmentEditorVisible = ref(false),
  segmentSaving = ref(false)
async function saveInlineSegment(payload: { create?: SegmentCreateDTO }) {
  if (segmentSaving.value || !payload.create) return
  if (payload.create.status !== 1) {
    ElMessage.error('请选择启用状态，才能用于当前邮件活动')
    return
  }
  segmentSaving.value = true
  try {
    const created = unwrap(await createSegment(payload.create))
    segments.value = [
      ...segments.value.filter((item) => item.id !== created.id),
      created,
    ]
    form.segmentId = created.id
    segmentEditorVisible.value = false
    ElMessage.success('客群已创建并选中')
    try {
      segments.value = unwrap(await listSegments())
    } catch (e) {
      optionsError.value = `客群已创建，但列表刷新失败：${failure(e)}`
    }
  } catch (e) {
    ElMessage.error(failure(e))
  } finally {
    segmentSaving.value = false
  }
}
const audience = ref<WorkflowPreflight['audience']>(),
  audienceLoading = ref(false),
  audienceError = ref('')
const isInvitation = computed(() => campaignType(form.variables) === 'CREATOR_INVITATION')
const roster = ref<InvitationRoster>()
let audienceVersion = 0
async function loadAudience() {
  const version = ++audienceVersion
  audience.value = undefined
  audienceError.value = ''
  if (!form.segmentId) {
    audienceLoading.value = false
    return
  }
  audienceLoading.value = true
  try {
    if (isInvitation.value && (!id.value || !revision.value || dirty.value))
      throw new Error('请先保存当前版本再查看邀约名单')
    const result = isInvitation.value
      ? unwrap(await invitationRoster(id.value!, revision.value!)).audience
      : unwrap(await workflowAudience(form.segmentId))
    if (version === audienceVersion) audience.value = result
  } catch (e) {
    if (version === audienceVersion) audienceError.value = failure(e)
  } finally {
    if (version === audienceVersion) audienceLoading.value = false
  }
}

const confirmation = ref<WorkflowPreflight>(),
  accepted = ref(false),
  savedSnapshot = ref(JSON.stringify(form))
let checkedSnapshot = '',
  checkVersion = 0,
  leaving = false
let savedPayload: WorkflowPayload | undefined
const dirty = computed(() => JSON.stringify(form) !== savedSnapshot.value)
watch([() => form.segmentId, isInvitation, dirty, revision], loadAudience)
async function approveRoster() {
  if (!isInvitation.value || busy.value || checking.value) return
  busy.value = true
  error.value = ''
  try {
    if ((dirty.value || !id.value) && !(await save())) return
    const workflowId = id.value!, version = revision.value!
    const current = unwrap(await invitationRoster(workflowId, version))
    if (!current.approved) {
      if (!current.count) throw new Error('名单为空')
      await ElMessageBox.confirm(
        `批准「${form.name}」第 ${version} 版的 ${current.count} 人名单？仅用于本次邀约，不会修改营销许可或立即发送。`,
        '批准单次邀约', { confirmButtonText: '批准本次邀约', cancelButtonText: '取消' })
      roster.value = unwrap(await approveInvitation(workflowId, version, current.fingerprint))
    }
    await check()
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') error.value = failure(e)
  } finally {
    busy.value = false
  }
}
const steps = ['基本信息', '邮件内容', '目标受众', '发送安排', '确认启动'],
  weekdays = [
    '星期一',
    '星期二',
    '星期三',
    '星期四',
    '星期五',
    '星期六',
    '星期日',
  ],
  zones = [
    'Asia/Shanghai',
    'UTC',
    'America/New_York',
    'America/Los_Angeles',
    'Europe/London',
    'Asia/Tokyo',
  ]
const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const onceDate = computed({
  get: () => (form.scheduledAt ? new Date(form.scheduledAt) : null),
  set: (v: Date | null) => {
    form.scheduledAt = scheduledInstant(v)
    if (v) form.timeZone = browserZone
  },
})
const scheduleSummary = computed(() =>
  form.mode === 'IMMEDIATE'
    ? '立即发送'
    : form.mode === 'ONCE'
      ? `${form.scheduledAt ? new Date(form.scheduledAt).toLocaleString() : '未设置'} · ${browserZone}`
      : `${form.mode === 'WEEKLY' ? weekdays[form.dayOfPeriod - 1] : `每月 ${form.dayOfPeriod} 日`} ${form.sendTime} · ${form.timeZone}`,
)
watch(
  () => JSON.stringify(form),
  () => {
    roster.value = undefined
    confirmation.value = undefined
    accepted.value = false
    checkedSnapshot = ''
    ++checkVersion
    checking.value = false
  },
)
async function loadOptions() {
  optionsLoading.value = true
  optionsError.value = ''
  try {
    segments.value = unwrap(await listSegments())
  } catch (e) {
    optionsError.value = failure(e)
  } finally {
    optionsLoading.value = false
  }
}
async function save(): Promise<boolean> {
  if (!ready.value || saving.value || locked.value) return false
  saving.value = true
  error.value = ''
  try {
    const snapshot = JSON.stringify(form)
    const result = unwrap(
      await saveWorkflow({
        id: id.value,
        revision: revision.value,
        payload: JSON.parse(snapshot),
      }),
    )
    id.value = result.id
    revision.value = result.revision
    confirmation.value = undefined
    roster.value = undefined
    savedPayload = result.payload
    savedSnapshot.value = snapshot
    if (route.params.id !== String(result.id)) {
      leaving = true
      await router.replace(`/marketing/campaigns/${result.id}/edit`)
      leaving = false
    }
    ElMessage.success('草稿已保存')
    return true
  } catch (e) {
    error.value = failure(e)
    return false
  } finally {
    saving.value = false
  }
}
function validateStep() {
  if (step.value === 0 && !form.name.trim()) throw new Error('请填写活动名称')
  if (step.value === 1) {
    validateMail(form.subject, form.contentHtml, form.variables)
  }
  if (step.value === 2 && !form.segmentId) throw new Error('请选择目标分群')
  if (
    step.value === 3 &&
    form.mode === 'ONCE' &&
    (!form.scheduledAt || Date.parse(form.scheduledAt) <= Date.now())
  )
    throw new Error('请选择未来的发送时间')
}
async function next() {
  error.value = ''
  try {
    validateStep()
    step.value++
    if (step.value === 4) await check()
  } catch (e) {
    error.value =
      e instanceof SyntaxError ? '邮件变量不是有效 JSON' : failure(e)
  }
}
async function check() {
  const version = ++checkVersion,
    snapshot = JSON.stringify(form)
  checking.value = true
  confirmation.value = undefined
  accepted.value = false
  error.value = ''
  try {
    if (isInvitation.value) {
      roster.value = undefined
      if (dirty.value || !id.value || !revision.value) throw new Error('批准名单时将保存当前邀约版本')
      const current = unwrap(await invitationRoster(id.value, revision.value))
      if (version !== checkVersion) return
      roster.value = current
      if (!current.approved) throw new Error('请先批准本次邀约名单')
    }
    const result = isInvitation.value
      ? unwrap(await invitationPreflight(id.value!, revision.value!))
      : unwrap(await preflightWorkflow(preflightPayload(snapshot, savedSnapshot.value, savedPayload)))
    if (version === checkVersion && snapshot === JSON.stringify(form)) {
      confirmation.value = result
      checkedSnapshot = snapshot
    }
  } catch (e) {
    if (version === checkVersion) error.value = failure(e)
  } finally {
    if (version === checkVersion) checking.value = false
  }
}
async function activate() {
  if (
    busy.value ||
    !accepted.value ||
    !confirmation.value ||
    checkedSnapshot !== JSON.stringify(form)
  )
    return
  busy.value = true
  const confirmationToken = confirmation.value.confirmationToken
  try {
    if ((dirty.value || !id.value) && !(await save())) return
    if (checkedSnapshot !== JSON.stringify(form))
      throw new Error('内容已更改，请重新检查')
    unwrap(
      await activateWorkflow(id.value!, revision.value!, confirmationToken),
    )
    leaving = true
    ElMessage.success('邮件活动已启动')
    await router.push('/marketing/campaigns')
  } catch (e) {
    error.value = failure(e)
  } finally {
    busy.value = false
  }
}
const testEmail = ref('')
const testVisible = ref(false),
  testing = ref(false)
async function sendTest() {
  if (testing.value) return
  testing.value = true
  try {
    const result = unwrap(
      await testWorkflow(
        JSON.parse(JSON.stringify(form)),
        testEmail.value || undefined,
      ),
    )
    ElMessage.info(result || '测试请求已处理，请检查返回状态')
    testVisible.value = false
  } catch (e) {
    ElMessage.error(failure(e))
  } finally {
    testing.value = false
  }
}
onBeforeRouteLeave(async () => {
  if (leaving || !dirty.value) return true
  try {
    await ElMessageBox.confirm(
      '当前修改尚未保存。离开后这些修改将丢失。',
      '离开编辑器',
      { confirmButtonText: '放弃修改并离开', cancelButtonText: '继续编辑' },
    )
    return true
  } catch {
    return false
  }
})
onMounted(() => {
  loadOptions()
  loadCampaign()
})
async function loadCampaign() {
  if (route.params.id) {
    loading.value = true
    loadError.value = ''
    try {
      const result = unwrap(await getWorkflow(Number(route.params.id)))
      id.value = result.id
      revision.value = result.revision
      savedPayload = result.payload
      Object.assign(form, hydrateWorkflowPayload(result.payload))
      locked.value = result.status === 'ACTIVE'
      savedSnapshot.value = JSON.stringify(form)
    } catch (e) {
      loadError.value = `活动 #${route.params.id} 加载失败，${failure(e)}`
    } finally {
      loading.value = false
    }
  } else {
    const segment = Number(route.query.segmentId)
    if (segment > 0) form.segmentId = segment
  }
}
</script>
<style scoped>
.wizard {
  padding: 8px;
}
header {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 24px;
  flex-wrap: wrap;
}
h1 {
  font-size: 22px;
  margin: 0;
}
header span {
  margin-left: auto;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.el-steps {
  margin: 24px 0;
}
section {
  margin: 28px 0;
}
.narrow {
  max-width: 680px;
  min-height: 360px;
}
h2 {
  font-size: 20px;
  margin: 0 0 24px;
}
p,
small {
  color: var(--el-text-color-secondary);
  line-height: 1.7;
}
.email-layout,
.confirmation-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 28px;
}
.email-layout section {
  margin: 0;
}
footer {
  position: sticky;
  bottom: 0;
  z-index: 2;
  background: var(--el-bg-color);
  padding: 18px 0;
  display: flex;
  align-items: center;
  gap: 16px;
  border-top: 1px solid var(--el-border-color);
}
footer span {
  margin-right: auto;
  color: var(--el-text-color-secondary);
}
iframe {
  width: 100%;
  height: 580px;
  border: 1px solid var(--el-border-color);
  background: white;
}
@media (max-width: 1000px) {
  .email-layout,
  .confirmation-grid {
    grid-template-columns: 1fr;
  }
}
</style>
