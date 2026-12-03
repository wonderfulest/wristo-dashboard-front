<template>
  <div class="email-template-edit">
    <div class="header">
      <div class="header-actions">
        <el-button @click="backToList">返回列表</el-button>
        <el-button type="primary" :loading="saving" @click="saveHtml">保存</el-button>
      </div>
    </div>

    <div class="template-columns"><div>
    <el-form label-width="120px" class="meta-form">
      <el-form-item label="模板名称">
        <el-input v-model="detailEditable.name" disabled />
      </el-form-item>
      <el-form-item label="模板文件名">
        <el-input v-model="detailEditable.templateFileName" disabled />
      </el-form-item>
      <el-form-item label="邮件主题">
        <el-input v-model="detailEditable.subject" maxlength="200" />
      </el-form-item>
      <el-form-item label="变量说明">
        <el-input v-model="detailEditable.variables" type="textarea" :rows="3" :maxlength="200" show-word-limit />
      </el-form-item>
      <el-form-item label="变量 JSON">
        <el-input v-model="variablesJson" type="textarea" :rows="4" placeholder='{"userName":"测试"}' @blur="formatVariablesJson" />
      </el-form-item>
    </el-form>
    <div class="editor-block">
      <div class="editor-toolbar">
        <span>HTML 内容</span>
      </div>
      <el-input v-model="contentHtml" type="textarea" :rows="24" placeholder="在此编辑模板HTML..." />
    </div>

    </div><WorkflowMailPreview :payload="previewPayload" /></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/store/user'
import { getEmailTemplateById, updateEmailTemplateHtml, updateEmailTemplate } from '@/api/email-template'
import type { EmailTemplate } from '@/types/email-template'
import { generateVariablesJsonFromHtml, formatJsonPretty } from '@/utils/mock-data'

import WorkflowMailPreview from './components/WorkflowMailPreview.vue'
import { newWorkflowPayload } from '@/api/marketing-workflow'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const id = Number(route.params.id)
const loading = ref(false)
const saving = ref(false)
const detail = ref<EmailTemplate | null>(null)
const detailEditable = ref<Partial<EmailTemplate>>({})
const contentHtml = ref('')
const variablesJson = ref('')
const previewPayload = computed(() => ({ ...newWorkflowPayload(), templateId: id, subject: detailEditable.value.subject || '', contentHtml: contentHtml.value, variables: variablesJson.value || '{}' }))


const formatVariablesJson = () => {
  if (!variablesJson.value) return
  variablesJson.value = formatJsonPretty(variablesJson.value)
}

const fetchDetail = async () => {
  loading.value = true
  try {
    const res = await getEmailTemplateById(id)
    if (res.code === 0 && res.data) {
      detail.value = res.data
      detailEditable.value = { ...res.data }
      contentHtml.value = res.data.contentHtml || ''
      if (!variablesJson.value && contentHtml.value) {
        variablesJson.value = generateVariablesJsonFromHtml(contentHtml.value)
      }
    }
  } finally {
    loading.value = false
  }
}


const saveHtml = async () => {
  const desc = (detailEditable.value.variables || '').toString()
  if (desc.length > 200) { ElMessage.error('变量说明不能超过200字符'); return }
  saving.value = true
  try {
    const lastEditor = (userStore.userInfo as any)?.name || (userStore.userInfo as any)?.email || 'admin'
    const res = await updateEmailTemplateHtml(id, { contentHtml: contentHtml.value, lastEditor })
    if (res.code !== 0) throw new Error(res.msg || '正文保存失败')
    try {
      const meta = await updateEmailTemplate(id, { variables: desc, subject: detailEditable.value.subject })
      if (meta.code !== 0) throw new Error(meta.msg || '请求失败')
    } catch (e) {
      ElMessage.error(`正文已保存，但主题与变量说明保存失败：${e instanceof Error ? e.message : '请求失败'}`)
      return
    }
    ElMessage.success('保存成功')
    await fetchDetail()
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '正文保存失败')
  } finally {
    saving.value = false
  }
}

const backToList = () => {
  router.push({ path: '/marketing/email-templates' })
}

onMounted(fetchDetail)
</script>

<style scoped lang="scss">
.email-template-edit {
  padding: 24px;
  background: #fff;
  border-radius: 8px;
}
.template-columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; }
@media (max-width: 1000px) { .template-columns { grid-template-columns: 1fr; } }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.header-actions { display: flex; gap: 12px; }
.meta-form { margin-bottom: 16px; }
.editor-block { border: 1px solid #e5e6eb; border-radius: 8px; padding: 12px; background: #fafafa; }
.editor-toolbar { display: flex; gap: 12px; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.variables-block { margin-top: 16px; border: 1px solid #e5e6eb; border-radius: 8px; padding: 12px; background: #fafafa; }
</style>
