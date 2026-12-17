<template>
  <el-button @click="open">设备分类推荐</el-button>
  <el-drawer v-model="visible" title="设备分类推荐" size="min(680px, 100%)" append-to-body>
    <div v-loading="loading" class="settings">
      <p>选择设备系列后，按顺序展示有兼容表盘的分类和标签。共用型号会交替展示相关人群的推荐。</p>
      <el-select v-model="index" aria-label="适用人群">
        <el-option v-for="(row,i) in rules" :key="row.audience" :value="i"
          :label="row.title + (row.enabled ? '' : '（已停用）')" />
      </el-select>
      <template v-if="current">
        <div class="controls">
          <el-switch v-model="current.enabled" active-text="启用推荐" />
          <label>最多展示 <el-input-number v-model="current.displayLimit" :min="1" :max="8" size="small" /></label>
        </div>
        <strong>设备系列</strong>
        <el-select v-model="current.families" multiple filterable placeholder="选择设备系列">
          <el-option v-for="family in families" :key="family" :value="family" :label="family"
            :disabled="rules.some(row => row.audience !== current?.audience && row.families.includes(family))" />
        </el-select>
        <strong>推荐顺序 · {{ current.picks.length }} / 24</strong>
        <el-select v-model="choice" filterable clearable placeholder="搜索并添加分类或标签" :disabled="current.picks.length >= 24" @change="add">
          <el-option v-for="item in options" :key="item.id" :value="item.id"
            :label="label(item.id)" :disabled="current.picks.includes(item.id)" />
        </el-select>
        <draggable :key="current.audience" v-model="current.picks" :item-key="keyOf" handle=".handle" :animation="150">
          <template #item="{element, index:position}">
            <div class="pick">
              <span class="handle">⠿　{{ position + 1 }}</span>
              <span>{{ label(element) }}</span>
              <el-button text :disabled="!position" @click="move(position,-1)">上移</el-button>
              <el-button text :disabled="position === current.picks.length-1" @click="move(position,1)">下移</el-button>
              <el-button text type="danger" @click="current.picks.splice(position,1)">移除</el-button>
            </div>
          </template>
        </draggable>
      </template>
    </div>
    <template #footer>
      <el-button @click="visible=false">取消</el-button>
      <el-button type="primary" :loading="loading" :disabled="!rules.length" @click="save">保存全部人群</el-button>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import draggable from 'vuedraggable'
import { ElMessage } from 'element-plus'
import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

interface Rule {
  audience:string
  title:string
  enabled:boolean
  displayLimit:number
  families:string[]
  picks:number[]
}
interface Option { id:number; name:string; zh?:string; slug:string }
interface Settings { rules:Rule[]; options:Option[]; families:string[] }
const path = '/admin/categories/device-picks'
const visible = ref(false)
const loading = ref(false)
const index = ref(0)
const choice = ref<number>()
const options = ref<Option[]>([])
const families = ref<string[]>([])
const rules = ref<Rule[]>([])
const current = computed(() => rules.value[index.value])
const keyOf = (id:number) => id
function label(id:number) {
  const item = options.value.find(o => o.id === id)
  return item ? (id > 0 ? '分类 · ' : '标签 · ') + (item.zh || item.name) + ' / ' + item.slug : '已停用，请移除 ' + id
}
function add(id:number) {
  if (id && !current.value.picks.includes(id)) current.value.picks.push(id)
  choice.value = undefined
}
function move(i:number, offset:number) {
  const list = current.value.picks
  list.splice(i+offset,0,...list.splice(i,1))
}
async function open() {
  visible.value = true
  loading.value = true
  rules.value = []
  index.value = 0
  try {
    const res:ApiResponse<Settings> = await instance.get(path)
    if (res.code !== 0 || !res.data) throw new Error('读取配置失败')
    rules.value = res.data.rules
    options.value = res.data.options
    families.value = res.data.families
  } catch { ElMessage.error('无法读取设备分类推荐，请重试') }
  finally { loading.value = false }
}
async function save() {
  const invalid = rules.value.findIndex(row => (row.enabled && (!row.families.length || !row.picks.length))
    || row.picks.some(id => !options.value.some(o => o.id === id)) || !Number.isInteger(row.displayLimit))
  if (invalid >= 0) {
    index.value = invalid
    ElMessage.warning('请检查该人群的系列、推荐项和展示数量')
    return
  }
  loading.value = true
  try {
    const res:ApiResponse<boolean> = await instance.post(path,rules.value)
    if (res.code !== 0 || !res.data) throw new Error('保存失败')
    ElMessage.success('已保存设备分类推荐')
    visible.value = false
  } catch { ElMessage.error('推荐未保存，请检查配置后重试') }
  finally { loading.value = false }
}
</script>
<style scoped>
.settings { display:grid; gap:14px; min-height:120px; }
.settings p { margin:0; color:var(--el-text-color-secondary); line-height:1.6; }
.controls,.pick { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
.controls { justify-content:space-between; }
.pick { padding:8px 0; border-bottom:1px solid var(--el-border-color-lighter); font-size:14px; }
.pick span:nth-child(2) { flex:1; min-width:120px; overflow-wrap:anywhere; }
.pick button { margin:0; padding:6px; }
.handle { cursor:grab; color:var(--el-text-color-secondary); }
</style>
