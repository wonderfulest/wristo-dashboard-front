<template>
  <div class="wizard" v-loading="loading">
    <header>
      <el-button @click="router.push('/marketing/campaigns')"
        >返回工作区</el-button
      >
      <h1>{{ id ? '编辑邮件活动' : '新建邮件活动' }}</h1>
      <span>{{ dirty ? '有未保存修改' : id ? '草稿已保存' : '尚未保存' }}</span
      ><el-button
        :loading="saving"
        :disabled="locked || loading || busy || templateLoading"
        @click="save"
        >保存草稿</el-button
      >
    </header>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-alert
      v-if="locked"
      title="活动正在运行，请先在工作区暂停，再编辑内容和排期。"
      type="warning"
      :closable="false"
    />
    <el-steps :active="step" finish-status="success" simple
      ><el-step v-for="title in steps" :key="title" :title="title"
    /></el-steps>
    <el-form
      v-if="!locked"
      label-position="top"
      :disabled="saving || busy || loading || templateLoading"
      @submit.prevent
    >
      <section v-if="step === 0" class="narrow">
        <h2>这封邮件的目标是什么？</h2>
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
          <el-form-item label="从模板开始"
            ><el-select
              :model-value="form.templateId"
              filterable
              clearable
              :loading="optionsLoading || templateLoading"
              placeholder="选择模板复制内容"
              style="width: 100%"
              @change="chooseTemplate"
              ><el-option
                v-for="t in templates"
                :key="t.id"
                :value="t.id"
                :label="t.name" /></el-select
            ><small
              >选择模板会替换当前主题与 HTML，原模板不会被修改。</small
            ></el-form-item
          ><el-form-item label="邮件主题" required
            ><el-input
              v-model="form.subject"
              maxlength="200"
              placeholder="收件人看到的主题" /></el-form-item
          ><el-form-item label="推荐应用"
            ><AppSearchSelect v-model="form.productIds" multiple width="100%"
          /></el-form-item>
          <p>使用所选模板的原文，不会自动翻译邮件。</p>
          <el-form-item label="模板变量（JSON 对象）"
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
          ><el-descriptions-item label="有效邮箱">{{
            audience.valid
          }}</el-descriptions-item
          ><el-descriptions-item label="无效邮箱">{{
            audience.invalid
          }}</el-descriptions-item
          ><el-descriptions-item label="重复邮箱">{{
            audience.duplicates
          }}</el-descriptions-item></el-descriptions
        >
        <p>
          确认步骤会重新计算当前分群中的有效邮箱并去重。立即或定时一次发送会在确认时固定收件人；周期发送每期重新计算。实际投递还受额度和发送状态影响。
        </p>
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
            ><el-radio-button value="WEEKLY">每周</el-radio-button
            ><el-radio-button value="MONTHLY"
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
          ><small>周期发送每期会使用届时最新的分群成员。</small></template
        >
      </section>
      <section v-if="step === 4">
        <h2>确认并启动</h2>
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
                ><el-descriptions-item label="无效邮箱 / 重复邮箱"
                  >{{ confirmation.audience.invalid }} /
                  {{ confirmation.audience.duplicates }}</el-descriptions-item
                ><el-descriptions-item label="当前有效收件人">{{
                  confirmation.audience.valid
                }}</el-descriptions-item></el-descriptions
              >
              <p>
                人数计算于
                {{
                  new Date(confirmation.audience.calculatedAt).toLocaleString()
                }}。单次发送会在确认时固定收件人；周期发送每期重新计算。实际投递仍受额度与发送状态影响。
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
    <footer v-if="!locked">
      <el-button :disabled="step === 0 || saving || busy" @click="step--"
        >上一步</el-button
      ><span>{{ step + 1 }} / 5</span
      ><el-button
        v-if="step < 4"
        type="primary"
        :disabled="saving || busy || loading || templateLoading"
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
      title="发送一封真实测试邮件"
      width="480px"
      :close-on-click-modal="!testing"
      :show-close="!testing"
      ><p>使用当前编辑内容，仅发送到下方指定邮箱。不会触发分群发送。</p>
      <el-input
        v-model="testEmail"
        type="email"
        placeholder="测试收件邮箱"
        aria-label="测试收件邮箱"
      /><template #footer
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
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  hydrateWorkflowPayload,
  workflowAudience,
  newWorkflowPayload,
  saveWorkflow,
  getWorkflow,
  preflightWorkflow,
  activateWorkflow,
  testWorkflow,
  unwrap,
  failure,
  type WorkflowPreflight,
} from '@/api/marketing-workflow'
import {
  fetchEmailTemplatePage,
  getEmailTemplateById,
} from '@/api/email-template'
import {
  createSegment,
  listSegments,
  type SegmentCreateDTO,
  type SegmentVO,
} from '@/api/segment'
import type { EmailTemplate } from '@/types/email-template'
import { validateMail, scheduledInstant } from '@/utils/marketingWorkflow'
import AppSearchSelect from '@/components/common/AppSearchSelect.vue'
import SegmentEditorDialog from './components/SegmentEditorDialog.vue'
import WorkflowMailPreview from './components/WorkflowMailPreview.vue'
const route = useRoute(),
  router = useRouter(),
  form = reactive(newWorkflowPayload()),
  id = ref<number>(),
  revision = ref<number>(),
  step = ref(0)
const loading = ref(false),
  saving = ref(false),
  busy = ref(false),
  locked = ref(false),
  error = ref(''),
  checking = ref(false)
const templates = ref<EmailTemplate[]>([]),
  segments = ref<SegmentVO[]>([]),
  optionsLoading = ref(false),
  optionsError = ref(''),
  templateLoading = ref(false)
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
    const result = unwrap(await workflowAudience(form.segmentId))
    if (version === audienceVersion) audience.value = result
  } catch (e) {
    if (version === audienceVersion) audienceError.value = failure(e)
  } finally {
    if (version === audienceVersion) audienceLoading.value = false
  }
}
watch(() => form.segmentId, loadAudience)
const confirmation = ref<WorkflowPreflight>(),
  accepted = ref(false),
  savedSnapshot = ref(JSON.stringify(form))
let checkedSnapshot = '',
  checkVersion = 0,
  templateVersion = 0,
  leaving = false
const dirty = computed(() => JSON.stringify(form) !== savedSnapshot.value)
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
    const [s, t] = await Promise.all([
      listSegments(),
      fetchEmailTemplatePage({ pageNum: 1, pageSize: 100 }),
    ])
    segments.value = unwrap(s)
    const first = unwrap(t),
      all = [...first.list]
    for (let pageNum = 2; all.length < first.total; pageNum++) {
      const page = unwrap(
        await fetchEmailTemplatePage({ pageNum, pageSize: 100 }),
      )
      if (!page.list.length) throw new Error('模板列表不完整')
      all.push(...page.list)
    }
    templates.value = all.filter(
      (t) =>
        t.isActive === 1 &&
        !/^(?:zh\/)?(?:campaign-run-|workflow-)/.test(t.templateFileName || ''),
    )
  } catch (e) {
    optionsError.value = failure(e)
  } finally {
    optionsLoading.value = false
  }
}
async function chooseTemplate(value?: number) {
  const version = ++templateVersion
  if (!value) {
    form.templateId = null
    return
  }
  try {
    if (form.contentHtml || form.subject)
      await ElMessageBox.confirm(
        '将替换当前邮件主题和 HTML，是否继续？',
        '应用模板',
      )
    templateLoading.value = true
    const t = unwrap(await getEmailTemplateById(value))
    if (version !== templateVersion) return
    form.templateId = value
    form.subject = t.subject
    form.contentHtml = t.contentHtml || ''
    if (!t.contentHtml) ElMessage.warning('此模板没有可编辑的 HTML，请补充内容')
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') error.value = failure(e)
  } finally {
    if (version === templateVersion) templateLoading.value = false
  }
}
async function save(): Promise<boolean> {
  if (saving.value || locked.value) return false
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
    if (!form.templateId) throw new Error('请选择邮件模板以确定发件人')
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
      e instanceof SyntaxError ? '模板变量不是有效 JSON' : failure(e)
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
    const result = unwrap(await preflightWorkflow(JSON.parse(snapshot)))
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
const testVisible = ref(false),
  testEmail = ref(''),
  testing = ref(false)
async function sendTest() {
  if (testing.value) return
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail.value.trim())) {
    ElMessage.error('请填写有效测试邮箱')
    return
  }
  testing.value = true
  try {
    const result = unwrap(
      await testWorkflow(
        JSON.parse(JSON.stringify(form)),
        testEmail.value.trim(),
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
onMounted(async () => {
  loadOptions()
  if (route.params.id) {
    loading.value = true
    try {
      const result = unwrap(await getWorkflow(Number(route.params.id)))
      id.value = result.id
      revision.value = result.revision
      Object.assign(form, hydrateWorkflowPayload(result.payload))
      locked.value = result.status === 'ACTIVE'
      savedSnapshot.value = JSON.stringify(form)
    } catch (e) {
      error.value = failure(e)
      locked.value = true
    } finally {
      loading.value = false
    }
  } else {
    const segment = Number(route.query.segmentId)
    if (segment > 0) form.segmentId = segment
  }
})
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
