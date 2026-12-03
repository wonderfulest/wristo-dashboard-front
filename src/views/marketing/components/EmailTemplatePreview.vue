<template>
  <section class="email-preview" v-loading="loading">
    <div class="preview-toolbar">
      <span>邮件正文预览</span>
      <el-button :loading="loading" @click="refresh">刷新预览</el-button>
    </div>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <iframe v-else-if="html" title="邮件正文预览" sandbox="" :srcdoc="html" />
    <el-empty v-else-if="!loading" description="变量已变更，请刷新预览" />
  </section>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { previewEmailTemplateJson } from '@/api/email-template'

const props = withDefaults(defineProps<{ templateId: number; variablesJson?: string }>(), { variablesJson: '' })
const html = ref('')
const loading = ref(false)
const error = ref('')
let requestId = 0

async function refresh() {
  const current = ++requestId
  html.value = ''
  error.value = ''
  loading.value = false
  try {
    const variables = JSON.parse(props.variablesJson.trim() || '{}')
    if (!variables || Array.isArray(variables) || typeof variables !== 'object') throw new Error()
  } catch {
    error.value = '变量必须是有效的 JSON 对象'
    return
  }
  loading.value = true
  try {
    const res = await previewEmailTemplateJson(props.templateId, props.variablesJson)
    if (current !== requestId) return
    if (res.code !== 0 || typeof res.data !== 'string' || !res.data.trim()) {
      error.value = '预览失败或正文为空，请检查模板和变量后重试'
      return
    }
    html.value = res.data
  } catch {
    if (current === requestId) error.value = '预览加载失败，请检查模板和变量后重试'
  } finally {
    if (current === requestId) loading.value = false
  }
}

watch(() => props.variablesJson, () => {
  requestId++
  html.value = ''
  error.value = ''
  loading.value = false
})
watch(() => props.templateId, refresh, { immediate: true })
onBeforeUnmount(() => { requestId++ })
</script>

<style scoped>
.email-preview { margin-top: 16px; min-height: 160px; }
.preview-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
iframe { width: 100%; height: 560px; border: 1px solid #dcdfe6; background: white; border-radius: 6px; }
</style>
