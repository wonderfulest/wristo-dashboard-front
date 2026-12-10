<template>
  <el-dialog v-model="visible" title="文本导入联系人" width="min(1100px, 96vw)" :close-on-click-modal="false">
    <p>支持从 Excel 复制的制表符文本（TSV）或规范 CSV，第一行为列名，邮箱必填。性别缺失默认未知。</p>
    <el-button link type="primary" :disabled="busy" @click="useExample">填入格式示例</el-button>
    <el-input v-model="text" :disabled="busy" type="textarea" :rows="8" placeholder="邮箱,Instagram账号,显示名,性别,粉丝数" @input="invalidate" />
    <el-form label-position="top" class="defaults">
      <el-form-item label="本批获取来源"><el-input :disabled="busy" v-model="defaults.source" @input="invalidate" /></el-form-item>
      <el-form-item label="获取方式"><el-input :disabled="busy" v-model="defaults.sourceMethod" @input="invalidate" /></el-form-item>
      <el-form-item label="搜索关键词"><el-input :disabled="busy" v-model="defaults.sourceKeyword" @input="invalidate" /></el-form-item>
      <el-form-item label="负责人"><el-input disabled placeholder="自动记录当前登录账号" /></el-form-item>
    </el-form>
    <el-button :loading="busy" :disabled="!text.trim()" @click="preview">解析并预览</el-button>
    <template v-if="batch">
      <p>选择需要导入的行。错误与批内重复行不可选择；不同非空值的更新需勾选覆盖确认。空值不会覆盖已有资料。</p>
      <p>共 {{ batch.rows.length }} 行，可选 {{ batch.rows.filter(selectable).length }} 行。<el-button v-if="errors.length" link @click="downloadErrors">下载错误 CSV（{{ errors.length }} 行）</el-button></p>
      <el-table :data="batch.rows" max-height="340" @selection-change="selectRows">
        <el-table-column type="selection" :selectable="selectable" width="48" />
        <el-table-column prop="line" label="行号" width="65" />
        <el-table-column label="处理方式" width="95"><template #default="{ row }"><el-tag :type="row.action === 'error' || row.action === 'conflict' ? 'warning' : 'info'">{{ actionLabels[row.action as keyof typeof actionLabels] }}</el-tag></template></el-table-column>
        <el-table-column label="邮箱" min-width="220"><template #default="{ row }">{{ row.data?.email || '—' }}</template></el-table-column>
        <el-table-column label="Instagram" min-width="170"><template #default="{ row }">{{ row.data?.instagram || '待补齐' }}</template></el-table-column>
        <el-table-column label="性别" width="75"><template #default="{ row }">{{ genders[row.data?.gender as keyof typeof genders] || '未知' }}</template></el-table-column>
        <el-table-column label="核验与许可依据" min-width="235"><template #default="{ row }">
          <div v-if="row.data?.genderDecision">性别 {{ row.data.genderDecision }} · {{ row.data.genderDecisionEvidence }}</div>
          <div v-if="row.data?.creatorDecision">博主 {{ row.data.creatorDecision }} · {{ row.data.creatorDecisionEvidence }}</div>
          <div v-if="row.data?.permissionDecision">营销许可 {{ row.data.permissionDecision }} · {{ row.data.permissionDecisionEvidence }}</div>
        </template></el-table-column>
        <el-table-column prop="message" label="校验说明" min-width="260" />
      </el-table>
      <div class="confirm-options"><el-checkbox v-model="allowSharedEmail">允许不同联系人共用同一邮箱</el-checkbox><el-checkbox v-model="overwrite">确认覆盖预览中提示的非空字段差异</el-checkbox></div>
      <p>已选择 {{ selected.length }} / {{ batch.rows.length }} 行；未选择的行不会导入。</p>
    </template>
    <template v-if="result">
      <el-alert :title="`导入完成：成功 ${result.rows.filter(r => r.status === 'success').length} 行`" :type="result.rows.some(r => r.status === 'error') ? 'warning' : 'success'" :closable="false" />
      <p>新增 {{ result.rows.filter(r => r.status === 'success' && r.message === '已新增').length }}，更新 {{ result.rows.filter(r => r.status === 'success' && r.message === '已更新').length }}，失败 {{ result.rows.filter(r => r.status === 'error').length }}，未提交 {{ (batch?.rows.length || 0) - result.rows.length }}。</p>
      <el-button v-if="result.rows.some(r => r.status === 'error')" :loading="busy" @click="retryFailed">重试失败行</el-button>
      <el-table :data="result.rows" max-height="260"><el-table-column prop="line" label="行号" width="75" /><el-table-column label="结果" width="100"><template #default="{ row }">{{ resultLabels[row.status as keyof typeof resultLabels] }}</template></el-table-column><el-table-column prop="message" label="说明" /></el-table>
    </template>
    <template #footer><el-button :disabled="busy" @click="visible = false">关闭</el-button><el-button v-if="batch && !result" type="primary" :loading="busy" :disabled="!selected.length" @click="confirm">确认导入所选行</el-button></template>
  </el-dialog>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { contactApi, contactError, genders, type ImportPreview, type ImportResult, type ImportRow } from '@/api/marketing-contact'
const emit = defineEmits<{ imported: [] }>()
const visible = ref(false), busy = ref(false), text = ref('')
const defaults = ref({ source: 'Instagram', sourceMethod: '人工搜索', sourceKeyword: 'Garmin', owner: '' })
const batch = ref<ImportPreview>(), result = ref<ImportResult>(), selected = ref<ImportRow[]>([])
const allowSharedEmail = ref(false), overwrite = ref(false)
const actionLabels = { create: '新增', update: '更新', conflict: '待确认', error: '错误', duplicate: '批内重复' }
const resultLabels = { success: '成功', error: '失败', skipped: '跳过' }
let previewVersion = 0
const invalidate = () => { previewVersion++; batch.value = undefined; result.value = undefined; selected.value = []; overwrite.value = false; allowSharedEmail.value = false }
const open = () => { visible.value = true }
const useExample = () => { text.value = '邮箱,Instagram账号,显示名,性别,粉丝数\nlaura@example.com,swimbikerunlaura,Laura,未知,18358'; invalidate() }
const selectable = (row: ImportRow) => row.action !== 'error' && row.action !== 'duplicate'
const selectRows = (rows: ImportRow[]) => { selected.value = rows }
const errors = computed(() => [
  ...(batch.value?.rows.filter(row => !selectable(row)) || []),
  ...(result.value?.rows.filter(row => row.status === 'error') || [])
].sort((a, b) => a.line - b.line))
function downloadErrors() {
  const byLine = new Map(batch.value?.rows.map(row => [row.line, row.data]))
  const fields = new Set<string>(['email'])
  for (const row of errors.value) Object.keys(byLine.get(row.line) || {}).filter(key => key !== 'emailNormalized').forEach(key => fields.add(key))
  const rows = errors.value.map(row => {
    const values = new Map(Object.entries(byLine.get(row.line) || {}))
    return [String(row.line), row.message, ...Array.from(fields, key => String(values.get(key) ?? ''))]
  })
  const csv = [['行号', '错误原因', ...fields], ...rows].map(row => row.map(value => {
    const safe = /^[=+@\-\t\r]/.test(value) ? "'" + value : value
    return '"' + safe.replace(/"/g, '""') + '"'
  }).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'contact-import-errors.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function preview() {
  busy.value = true; invalidate()
  const version = previewVersion
  try { const response = await contactApi.preview(text.value, { ...defaults.value }); if (version === previewVersion) batch.value = response }
  catch (error) { ElMessage.error(contactError(error)) } finally { busy.value = false }
}
async function retryFailed() {
  if (!result.value || !batch.value) return
  const failed = new Set(result.value.rows.filter(row => row.status === 'error').map(row => row.line))
  selected.value = batch.value.rows.filter(row => failed.has(row.line))
  await confirm()
}
async function confirm() {
  if (!batch.value) return
  busy.value = true
  try {
    const response = await contactApi.confirm(batch.value.batchId, { lines: selected.value.map(r => r.line), allowSharedEmail: allowSharedEmail.value, overwrite: overwrite.value })
    const previous = new Map(result.value?.rows.map(row => [row.line, row]) || [])
    response.rows.forEach(row => { if (row.status !== 'skipped' || !previous.has(row.line)) previous.set(row.line, row) })
    result.value = { rows: [...previous.values()].sort((a, b) => a.line - b.line) }
    emit('imported')
  } catch (error) { ElMessage.error(contactError(error)) } finally { busy.value = false }
}
defineExpose({ open })
</script>
<style scoped>
p { color: var(--el-text-color-secondary); line-height: 1.6; }
.defaults { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-top: 16px; }
.confirm-options { display: flex; flex-wrap: wrap; gap: 6px 20px; margin-top: 12px; }
@media (max-width: 700px) { .defaults { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
