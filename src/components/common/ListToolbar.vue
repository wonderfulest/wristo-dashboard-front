<template>
  <div class="list-tools">
    <strong>{{ title }} · {{ total.toLocaleString() }}</strong>
    <slot />
    <el-tag v-for="view in model.views" :key="view.name" closable @close="remove(view.name)">
      <button :title="'应用筛选 ' + view.name" @click="emit('apply', view.filters)">{{ view.name }}</button>
    </el-tag>
    <el-button v-if="allowSave" text type="primary" @click="save">保存筛选</el-button>
    <div class="options">
      <el-radio-group v-model="model.density" size="small" aria-label="表格密度">
        <el-radio-button value="small">紧凑</el-radio-button><el-radio-button value="default">标准</el-radio-button
        ><el-radio-button value="large">宽松</el-radio-button>
      </el-radio-group>
      <el-popover trigger="click" width="230" placement="bottom-end">
        <template #reference><el-button size="small">显示列</el-button></template>
        <div class="columns">
          <el-checkbox
            v-for="col in columns"
            :key="col"
            :model-value="!model.hidden.includes(col)"
            @change="toggle(col)"
            >{{ col }}</el-checkbox
          >
        </div>
        <el-button link type="primary" @click="model.hidden = []">显示全部</el-button>
      </el-popover>
      <el-button size="small" :loading="loading" @click="emit('refresh')">刷新</el-button>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import type { ListPreferences } from '@/composables/useListView'
const model = computed(() => props.preferences)
const props = defineProps<{
  preferences: ListPreferences
  title: string
  total: number
  columns: string[]
  loading: boolean
  filters: Record<string, unknown>
  allowSave: boolean
}>()
const emit = defineEmits<{ apply: [filters: Record<string, unknown>]; refresh: [] }>()
function toggle(col: string) {
  model.value.hidden = model.value.hidden.includes(col)
    ? model.value.hidden.filter((c) => c !== col)
    : [...model.value.hidden, col]
}
async function save() {
  const answer = await ElMessageBox.prompt('筛选条件仅保存在当前浏览器，名称请勿包含个人信息。', '保存筛选', {
    inputValidator: (v) => (!!v?.trim() && v.trim().length <= 20) || '请输入 1–20 个字符',
  }).catch(() => null)
  if (!answer) return
  const name = answer.value.trim()
  if (model.value.views.some((v) => v.name === name)) {
    ElMessage.warning('该名称已使用')
    return
  }
  model.value.views.push({ name, filters: JSON.parse(JSON.stringify(props.filters)) })
}
async function remove(name: string) {
  if (await ElMessageBox.confirm('移除筛选「' + name + '」？', '删除筛选').catch(() => false))
    model.value.views = model.value.views.filter((v) => v.name !== name)
}
</script>
<style scoped>
.list-tools,
.options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.list-tools {
  margin: 14px 0;
  font-size: 14px;
}
.options {
  margin-left: auto;
}
.list-tools :deep(.el-button) {
  margin: 0;
}
.columns {
  display: grid;
  max-height: 50vh;
  overflow: auto;
}
button:not(.el-button) {
  cursor: pointer;
  background: none;
  border: 0;
  color: inherit;
  font: inherit;
  padding: 0 4px;
}
</style>
