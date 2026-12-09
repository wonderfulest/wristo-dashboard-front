<template>
  <el-dialog v-model="innerVisible" :title="isEdit ? '编辑分群' : '新增分群'" width="860" :close-on-click-modal="!pending" :close-on-press-escape="!pending" :show-close="!pending" @closed="onClosed">
    <el-form :model="form" label-width="100px" :disabled="pending">
      <el-form-item label="名称" required>
        <el-input v-model="form.name" maxlength="50" show-word-limit />
      </el-form-item>
      <el-alert v-if="cohortLocked" type="info" :closable="false" style="margin-bottom: 16px"
        :title="cohortSummary" description="名单及排除关系已固定。刷新会重新检查营销条件，名称、描述和状态仍可编辑。" />
      <el-form-item v-if="!cohortLocked" label="规则逻辑">
        <el-radio-group v-model="ruleBuilder.logic">
          <el-radio-button label="and">AND</el-radio-button>
          <el-radio-button label="or">OR</el-radio-button>
        </el-radio-group>
      </el-form-item>
      <el-form-item v-if="!cohortLocked" label="条件列表">
        <div class="conditions-wrap">
          <div class="condition-row" v-for="(c, idx) in ruleBuilder.conditions" :key="idx">
            <el-select v-model="c.field" @change="onFieldChange(c)" placeholder="字段" style="width: 280px">
              <el-option v-for="f in fieldOptions" :key="f.value" :label="f.label" :value="f.value" />
            </el-select>
            <el-select v-model="c.op" :disabled="c.field === 'bundle_purchase_region'" placeholder="操作符" style="width: 140px">
              <el-option v-for="op in ((c.field === 'email_domain' || isAppLoginField(c.field)) ? opOptions.filter(option => ['==', '!='].includes(option.value)) : opOptions)" :key="op.value" :label="op.label" :value="op.value" />
            </el-select>
            <template v-if="c.field === 'bundle_purchase_region'">
              <el-select v-model="c.value" placeholder="购买渠道" style="width: 340px">
                <el-option label="海外套餐购买" value="overseas" />
                <el-option label="国内套餐购买（含会员）" value="domestic" />
                <el-option label="未购买套餐（按成功订单判断，含国内会员）" value="none" />
              </el-select>
            </template>
            <template v-else-if="isAppLoginField(c.field)">
              <el-select v-model="c.value" style="width: 340px">
                <el-option label="已登录" value="1" />
                <el-option label="暂无登录记录" value="0" />
              </el-select>
            </template>
            <template v-else-if="c.op === 'between'">
              <el-input v-model="c.value" placeholder="最小值" style="width: 160px" />
              <span style="margin: 0 6px;">~</span>
              <el-input v-model="c.value2" placeholder="最大值" style="width: 160px" />
            </template>
            <template v-else>
              <el-input v-model="c.value" placeholder="值" style="width: 340px" />
            </template>
            <el-button type="danger" plain @click="removeCondition(idx)">删除</el-button>
          </div>
          <div>
            <el-button type="primary" plain @click="addCondition">新增条件</el-button>
          </div>
        </div>
      </el-form-item>
      <el-form-item v-if="!cohortLocked" label="规则JSON">
        <el-input :model-value="generatedRuleJson" type="textarea" :rows="6" readonly />
      </el-form-item>
      <el-form-item label="描述">
        <el-input v-model="form.description" type="textarea" :rows="3" maxlength="200" show-word-limit />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="form.status" style="width: 180px;">
          <el-option :value="1" label="启用" />
          <el-option :value="0" label="禁用" />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="pending" @click="innerVisible = false">取消</el-button>
      <el-button type="primary" :loading="saving || pending" @click="handleConfirm">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import type { SegmentCreateDTO, SegmentUpdateDTO, SegmentVO } from '@/api/segment'
import { getUserProfileColumns, type TableColumn } from '@/api/metadata'

const props = defineProps<{ visible: boolean; isEdit: boolean; initial: Partial<SegmentVO> | null; pending?: boolean }>()
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void; (e: 'submit', payload: { isEdit: boolean; id?: number; create?: SegmentCreateDTO; update?: SegmentUpdateDTO }): void }>()

const innerVisible = ref(false)
watch(() => props.visible, v => (innerVisible.value = v), { immediate: true })
watch(innerVisible, v => emit('update:visible', v))

const saving = ref(false)

type SegmentForm = {
  name: string
  code?: string
  category?: string
  type?: string
  ruleExpr?: string
  description?: string
  status?: number
}

const form = ref<SegmentForm>({
  name: '',
  code: '',
  category: '',
  type: '',
  ruleExpr: '',
  description: '',
  status: 1,
})

const ruleExtras = ref<Record<string, any>>({})
const cohortLocked = computed(() => Array.isArray(ruleExtras.value.fixedUserIds) || ruleExtras.value.excludeSeedSegmentId != null)
const cohortSummary = computed(() => Array.isArray(ruleExtras.value.fixedUserIds)
  ? `固定种子身份：${ruleExtras.value.fixedUserIds.length} 人`
  : `动态排除种子分群 #${ruleExtras.value.excludeSeedSegmentId}`)

// Field options from metadata
const purchaseRegionField = { label: '套餐购买渠道', value: 'bundle_purchase_region' }
const emailDomainField = { label: '邮箱域名（如 privaterelay.appleid.com）', value: 'email_domain' }
const appLoginFields = [
  { label: 'iOS App 登录标签', value: 'ios_app_logged_in' },
  { label: 'Android App 登录标签', value: 'android_app_logged_in' },
]
const isAppLoginField = (field: string) => appLoginFields.some(option => option.value === field)
const fieldOptions = ref<Array<{ label: string; value: string }>>([purchaseRegionField, emailDomainField, ...appLoginFields])
const loadUserProfileFields = async () => {
  try {
    const res = await getUserProfileColumns()
    const cols = (res.data || []) as TableColumn[]
    fieldOptions.value = [purchaseRegionField, emailDomainField, ...appLoginFields, ...cols.map(c => ({ label: `${c.comment || c.field} ${c.field}`.trim(), value: c.field }))]
  } catch {}
}

// Rule builder
type Logic = 'and' | 'or'
 type Condition = { field: string; op: '==' | '!=' | '>' | '<' | 'between' | 'like'; value?: string; value2?: string }
const ruleBuilder = ref<{ logic: Logic; conditions: Condition[] }>({ logic: 'and', conditions: [{ field: '', op: '==', value: '' }] })
const onFieldChange = (condition: Condition) => {
  condition.op = '=='
  condition.value = condition.field === 'bundle_purchase_region' ? 'overseas' : isAppLoginField(condition.field) ? '1' : ''
  condition.value2 = undefined
}
const addCondition = () => ruleBuilder.value.conditions.push({ field: '', op: '==', value: '' })
const removeCondition = (idx: number) => ruleBuilder.value.conditions.splice(idx, 1)
const opOptions = [
  { label: '=', value: '==' },
  { label: '≠', value: '!=' },
  { label: '>', value: '>' },
  { label: '<', value: '<' },
  { label: 'between', value: 'between' },
  { label: 'like', value: 'like' },
]
const generatedRuleJson = computed(() => {
  if (cohortLocked.value) return form.value.ruleExpr || '{}'
  const payload: any = { ...ruleExtras.value, logic: ruleBuilder.value.logic, conditions: [] as any[] }
  for (const c of ruleBuilder.value.conditions) {
    if (!c.field || !c.op) continue
    if (c.op === 'between') {
      payload.conditions.push({ field: c.field, op: 'between', value: [c.value, c.value2] })
    } else {
      payload.conditions.push({ field: c.field, op: c.op === '==' ? '=' : c.op, value: c.value })
    }
  }
  return JSON.stringify(payload)
})

const initFromInitial = () => {
  // base fields
  form.value = {
    name: props.initial?.name || '',
    code: (props.initial as any)?.code || '',
    category: (props.initial as any)?.category || '',
    type: (props.initial as any)?.type || '',
    ruleExpr: props.initial?.ruleExpr || '',
    description: props.initial?.description || '',
    status: props.initial?.status ?? 1,
  }
  // rule builder
  initRuleBuilder(props.initial?.ruleExpr)
}

const initRuleBuilder = (expr?: string) => {
  ruleExtras.value = {}
  try {
    const obj = expr ? JSON.parse(expr) : null
    if (obj && typeof obj === 'object') {
      const { logic, conditions, ...extras } = obj
      ruleExtras.value = extras
    }
    if (obj && Array.isArray(obj.conditions) && (obj.logic === 'and' || obj.logic === 'or')) {
      const conds: Condition[] = obj.conditions.map((it: any) => {
        if (it.op === 'between' && Array.isArray(it.value)) {
          return { field: it.field || '', op: 'between', value: it.value?.[0] ?? '', value2: it.value?.[1] ?? '' }
        }
        const op = it.op === '=' ? '==' : it.op
        return { field: it.field || '', op, value: it.value ?? '' }
      })
      ruleBuilder.value = { logic: obj.logic, conditions: conds.length ? conds : [{ field: '', op: '==', value: '' }] }
      return
    }
  } catch {}
  ruleBuilder.value = { logic: 'and', conditions: [{ field: '', op: '==', value: '' }] }
}

watch(() => props.initial, () => initFromInitial(), { immediate: true })

const handleConfirm = async () => {
  if (props.pending || saving.value || !form.value.name?.trim()) return
  form.value.ruleExpr = generatedRuleJson.value
  saving.value = true
  try {
    if (props.isEdit && props.initial?.id) {
      const { name, ruleExpr, description, status } = form.value
      const payload: SegmentUpdateDTO = { name, ruleExpr, description, status }
      emit('submit', { isEdit: true, id: props.initial.id, update: payload })
    } else {
      const { name, ruleExpr, description, status } = form.value
      const payload: SegmentCreateDTO = { name, ruleExpr, description, status }
      emit('submit', { isEdit: false, create: payload })
    }
  } finally {
    saving.value = false
  }
}

const onClosed = () => {
  // reset simple state if needed
}

loadUserProfileFields()
</script>

<style scoped>
.conditions-wrap { display: flex; flex-direction: column; gap: 10px; width: 100%; }
.condition-row { display: flex; align-items: center; gap: 8px; }
</style>
