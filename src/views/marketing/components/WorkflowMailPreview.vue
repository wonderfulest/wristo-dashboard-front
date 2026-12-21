<template>
  <section class="mail-preview" aria-label="邮件实时预览">
    <header>
      <strong>实时预览</strong
      ><el-radio-group v-model="device" size="small"
        ><el-radio-button value="desktop">桌面</el-radio-button
        ><el-radio-button value="mobile">手机</el-radio-button></el-radio-group
      ><el-button size="small" :loading="loading" @click="refresh"
        >刷新</el-button
      >
    </header>
    <label v-if="languages.length && !workflowId">
      按用户语言发送 · 预览语言
      <select v-model="language">
        <option v-for="code in languages" :key="code" :value="code">{{ code }}</option>
      </select>
    </label>
    <p class="hint">
      {{ loading ? '正在渲染当前修改…' : '预览当前编辑内容，不会发送邮件' }}
    </p>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <template v-if="mail"
      ><dl>
        <dt>主题</dt>
        <dd>{{ mail.subject }}</dd>
        <dt>发件人</dt>
        <dd>{{ mail.fromEmail }}</dd>
      </dl>
      <div class="viewport">
        <iframe
          :style="{ width: device === 'mobile' ? '375px' : '100%' }"
          title="邮件内容预览"
          sandbox=""
          referrerpolicy="no-referrer"
          :srcdoc="mail.html"
        /></div
    ></template>
    <el-empty
      v-else-if="!loading && !error"
      description="填写主题与 HTML 正文后显示预览"
    />
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { latestRequest } from '@/utils/marketingWorkflow'
import {
  previewSavedWorkflow,
  previewWorkflow,
  unwrap,
  failure,
  type WorkflowPayload,
  type MailPreview,
} from '@/api/marketing-workflow'
const props = defineProps<{ payload: WorkflowPayload; workflowId?: number }>()
const language = ref('en')
const languages = computed(() => {
  try {
    const vars = JSON.parse(props.payload.variables)
    return vars._mailLanguage === 'auto' ? Object.keys(vars._translations ?? {}) : []
  } catch {
    return []
  }
})
const device = ref('desktop'),
  mail = ref<MailPreview>(),
  error = ref(''),
  loading = ref(false)
const requests = latestRequest()
let timer: ReturnType<typeof setTimeout> | undefined
const canPreview = () =>
  !!props.workflowId ||
  !!(
    props.payload.subject?.trim() &&
    props.payload.contentHtml?.trim()
  )
async function refresh() {
  clearTimeout(timer)
  const current = requests.invalidate()
  mail.value = undefined
  error.value = ''
  loading.value = false
  if (!canPreview()) return
  loading.value = true
  try {
    const payload = JSON.parse(JSON.stringify(props.payload))
    if (languages.value.length) {
      payload.variables = JSON.stringify({ ...JSON.parse(payload.variables), _previewLanguage: language.value })
    }
    const result = props.workflowId
      ? unwrap(await previewSavedWorkflow(props.workflowId))
      : unwrap(await previewWorkflow(payload))
    if (requests.current(current)) mail.value = result
  } catch (e) {
    if (requests.current(current)) error.value = failure(e)
  } finally {
    if (requests.current(current)) loading.value = false
  }
}
watch(
  () => JSON.stringify([props.workflowId, props.payload, language.value]),
  () => {
    requests.invalidate()
    clearTimeout(timer)
    mail.value = undefined
    error.value = ''
    loading.value = canPreview()
    if (canPreview()) timer = setTimeout(refresh, 450)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  requests.invalidate()
  clearTimeout(timer)
})
</script>
<style scoped>
.mail-preview {
  background: #f5f7fa;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  padding: 18px;
  min-width: 0;
}
header {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
header strong {
  margin-right: auto;
}
.hint {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
dl {
  font-size: 13px;
  display: grid;
  grid-template-columns: 60px 1fr;
  gap: 8px;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
dt {
  color: var(--el-text-color-secondary);
}
.viewport {
  overflow: auto;
  text-align: center;
}
iframe {
  max-width: 100%;
  height: 580px;
  border: 0;
  background: white;
}
</style>
