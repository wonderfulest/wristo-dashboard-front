<template>
  <el-card shadow="never" v-loading="loading">
    <template #header><div class="key-header"><strong>OpenAI API Key 管理</strong><div>
      <el-button :disabled="saving || loading" @click="load">刷新 Key</el-button>
      <el-button :disabled="!state || saving || loading || !state.encryptionReady" @click="add">新增 Key</el-button>
      <el-button type="primary" :disabled="!state || loading" :loading="saving" @click="save">保存 Key 配置</el-button>
    </div></div></template>
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <template v-if="state">
      <el-alert v-if="!state.encryptionReady" title="服务端尚未配置密钥加密密钥，暂不可新增或替换 Key。" type="warning" :closable="false" />
      <el-switch v-model="state.managed" :disabled="saving" active-text="使用后台管理的 Key" inactive-text="使用服务端环境变量" />
      <p>当前保存状态：{{ savedStatus }}。下方修改保存后对新请求生效，正在执行的请求不受影响。</p>
      <p v-if="!state.managed">环境变量 Key：{{ state.environmentConfigured ? '已配置' : '未配置' }}。切换到后台管理后才会使用下方选择的 Key。</p>
      <el-table :data="state.keys">
        <TableActionColumn><template #default="{ row }"><el-button link type="danger" :disabled="saving" @click="remove(row.id)">删除</el-button></template></TableActionColumn>
        <el-table-column label="账号 / 备注" min-width="190"><template #default="{ row }"><el-input v-model="row.label" maxlength="150" :disabled="saving" placeholder="邮箱或用途备注" /></template></el-table-column>
        <el-table-column label="API Key" min-width="260"><template #default="{ row }"><el-input v-model="row.key" type="password" autocomplete="new-password" :disabled="saving || !state.encryptionReady" :placeholder="row.maskedKey ? `${row.maskedKey}（留空保留）` : '输入 API Key'" /></template></el-table-column>
        <el-table-column label="启用" width="90"><template #default="{ row }"><el-switch v-model="row.enabled" :disabled="saving" @change="disable(row)" /></template></el-table-column>
        <el-table-column label="当前选择" width="140"><template #default="{ row }">
          <el-button v-if="state.selectedId !== row.id" link type="primary" :disabled="saving || !row.enabled" @click="state.selectedId = row.id">设为当前 Key</el-button>
          <el-button v-else link :disabled="saving" @click="state.selectedId = null">已选择 · 取消</el-button>
        </template></el-table-column>
      </el-table>
      <p>启用只表示可供选择；只有当前选择的 Key 生效。后台管理模式未选择 Key 时，OpenAI 调用暂停，不会自动使用环境变量 Key。保存不会调用付费接口或验证模型权限。</p>
    </template>
  </el-card>
</template>
<script setup lang="ts">
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getOpenAiKeys, saveOpenAiKeys, type OpenAiKeysView, type OpenAiKeyItem } from '@/api/studioAi'
const emit = defineEmits<{ saved: [] }>()
const state = ref<OpenAiKeysView>()
const loading = ref(false), saving = ref(false), error = ref(''), savedStatus = ref('')
function apply(value: OpenAiKeysView) {
  state.value = value
  const selected = value.keys.find(k => k.id === value.selectedId && k.enabled)
  savedStatus.value = value.managed ? selected ? `后台 Key · ${selected.label}` : 'OpenAI 已暂停' : '服务端环境变量'
}
function failure(cause: unknown) {
  const e = cause as { msg?: string; response?: { data?: { msg?: string } } }
  error.value = e?.response?.data?.msg || e?.msg || (cause instanceof Error ? cause.message : '操作失败，请刷新核对后重试')
}
async function load() {
  loading.value = true; error.value = ''; state.value = undefined
  try { const r = await getOpenAiKeys(); if (r.code !== 0 || !r.data) throw new Error(r.msg || '读取失败'); apply(r.data) }
  catch (e) { failure(e) } finally { loading.value = false }
}
function add() { state.value?.keys.push({ id: crypto.randomUUID(), label: '', maskedKey: '', key: '', enabled: false }) }
function disable(row: OpenAiKeyItem) { if (!row.enabled && state.value?.selectedId === row.id) state.value.selectedId = null }
function remove(id: string) { if (state.value) { state.value.keys = state.value.keys.filter(k => k.id !== id); if (state.value.selectedId === id) state.value.selectedId = null } }
async function save() {
  if (!state.value || saving.value) return
  if (state.value.keys.some(k => !k.label.trim() || (!k.maskedKey && !k.key?.trim()))) { ElMessage.warning('请填写账号备注和新增 Key'); return }
  saving.value = true; error.value = ''
  try { const r = await saveOpenAiKeys(state.value); if (r.code !== 0 || !r.data) throw new Error(r.msg || '保存失败'); apply(r.data); ElMessage.success('Key 配置已保存'); emit('saved') }
  catch (e) { failure(e) } finally { saving.value = false }
}
onMounted(load)
</script>
<style scoped>
.key-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
p { color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.6; }
.el-switch { margin-top: 12px; }
</style>
