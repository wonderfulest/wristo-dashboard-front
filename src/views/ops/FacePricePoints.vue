<template>
  <el-card class="prices" shadow="never">
    <template #header>
      <div class="heading">
        <strong>单表盘价格点</strong>
        <div>
          <el-button :disabled="busy" @click="load">刷新价格</el-button>
          <el-button type="primary" :disabled="busy || !!error" @click="open()">新增价格点</el-button>
        </div>
      </div>
    </template>
    <p>按表盘美元售价匹配最近的档位，距离相同时取较低档。网站和微信小程序共用售价。停用档位后两端停售，微信商品发布状态只影响小程序。</p>
    <el-alert v-if="error" type="error" :closable="false" :title="error" />
    <el-table v-else v-loading="busy" :data="rows" empty-text="暂无价格点，请新增" stripe>
      <TableActionColumn>
        <template #default="{ row }">
          <el-button link type="primary" :disabled="busy" @click="open(row.point)">编辑</el-button>
          <el-button link :type="row.point.enabled ? 'danger' : 'primary'" :disabled="busy" @click="toggle(row.point)">
            {{ row.point.enabled ? '停用' : '启用' }}
          </el-button>
        </template>
      </TableActionColumn>
      <el-table-column label="美元档位" width="120" align="right">
        <template #default="{ row }">${{ money(row.point.usdCents) }}</template>
      </el-table-column>
      <el-table-column label="人民币售价" width="135" align="right">
        <template #default="{ row }"><b>¥{{ money(row.point.amountFen) }}</b></template>
      </el-table-column>
      <el-table-column label="微信商品 ID" prop="point.productId" min-width="215" show-overflow-tooltip />
      <el-table-column label="商品发布配置" width="135">
        <template #default="{ row }">
          <el-tag :type="row.published ? 'success' : 'warning'" effect="plain">{{ row.published ? '已配置' : '未配置' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="网站销售" width="110">
        <template #default="{ row }">{{ row.point.enabled && row.point.webEnabled ? '可售' : '已停用' }}</template>
      </el-table-column>
      <el-table-column label="档位状态" width="105">
        <template #default="{ row }">
          <el-tag :type="row.point.enabled ? 'success' : 'info'">{{ row.point.enabled ? '已启用' : '已停用' }}</el-tag>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="visible" :title="previous ? '编辑价格点' : '新增价格点'" width="min(480px, 94vw)"
      :close-on-click-modal="false" :close-on-press-escape="!busy" :show-close="!busy" append-to-body>
      <el-form label-position="top" :disabled="busy" @submit.prevent="submit">
        <el-form-item label="美元档位（美元）"><el-input v-model.trim="draft.usd" inputmode="decimal" /></el-form-item>
        <el-form-item label="人民币售价（元）"><el-input v-model.trim="draft.cny" inputmode="decimal" /></el-form-item>
        <el-form-item label="微信商品 ID"><el-input v-model.trim="draft.productId" maxlength="128" /></el-form-item>
        <el-form-item label="档位状态"><el-switch v-model="draft.enabled" active-text="启用" inactive-text="停用" /></el-form-item>
        <el-form-item label="允许国内网站销售"><el-switch v-model="draft.webEnabled" /></el-form-item>
        <el-alert type="warning" :closable="false" title="请核对微信商品 ID 与实际售价。保存会立即影响匹配范围和新订单，已有订单金额不变。" />
        <el-alert v-if="validation" class="validation" type="error" :closable="false" :title="validation" />
      </el-form>
      <template #footer>
        <el-button :disabled="busy" @click="visible = false">取消</el-button>
        <el-button type="primary" :loading="busy" @click="submit">保存价格点</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<script setup lang="ts">
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listPoints, savePoint, type PricePoint, type PriceRow } from '@/api/facePricePoints'

const rows = ref<PriceRow[]>([])
const previous = ref<PricePoint>()
const busy = ref(false), visible = ref(false)
const error = ref(''), validation = ref('')
const draft = ref({ usd: '', cny: '', productId: '', enabled: false, webEnabled: true })
const money = (value: number) => (value / 100).toFixed(2)

function cents(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return 0
  const [whole, fraction = ''] = value.split('.')
  const amount = Number(whole + fraction.padEnd(2, '0'))
  return amount <= 2147483647 ? amount : 0
}

async function load() {
  busy.value = true
  error.value = ''
  try { rows.value = await listPoints() }
  catch { error.value = '价格点读取失败，请刷新价格。' }
  finally { busy.value = false }
}

function open(point?: PricePoint) {
  previous.value = point
  validation.value = ''
  draft.value = {
    usd: point ? money(point.usdCents) : '', cny: point ? money(point.amountFen) : '',
    productId: point?.productId ?? '', enabled: point?.enabled ?? false, webEnabled: point?.webEnabled ?? true
  }
  visible.value = true
}

async function persist(point: PricePoint, before?: PricePoint) {
  if (busy.value) return
  busy.value = true
  try {
    const saved = await savePoint(point, before)
    visible.value = false
    if (saved.point.enabled && !saved.published) ElMessage.warning('已保存。该商品尚未配置微信发布，小程序暂不可购买。')
    else ElMessage.success('价格点已保存')
    await load()
  } catch (e) {
    const message = (e as { msg?: string })?.msg || '保存失败，请刷新价格后核对。'
    if (visible.value) validation.value = message
    else ElMessage.error(message)
  } finally { busy.value = false }
}

function submit() {
  const usdCents = cents(draft.value.usd), amountFen = cents(draft.value.cny)
  const { productId, enabled, webEnabled } = draft.value
  if (!usdCents || !amountFen) {
    validation.value = '请输入有效的正数价格，最多保留两位小数。'
    return
  }
  if (!/^[A-Za-z0-9_.-]{1,128}$/.test(productId)) {
    validation.value = '商品 ID 仅支持字母、数字、下划线、点和短横线。'
    return
  }
  void persist({ usdCents, amountFen, productId, enabled, webEnabled }, previous.value)
}

async function toggle(point: PricePoint) {
  const action = point.enabled ? '停用' : '启用'
  try {
    await ElMessageBox.confirm('确认' + action + ' $' + money(point.usdCents) + '（¥' + money(point.amountFen) +
      '）档位？' + (point.enabled ? '匹配此档的表盘将无法新购。' : '请确认微信商品已发布且售价一致。'),
      action + '价格点', { confirmButtonText: action, cancelButtonText: '取消', type: 'warning' })
  } catch { return }
  await persist({ ...point, enabled: !point.enabled }, point)
}
onMounted(load)
</script>

<style scoped>
.prices { margin-top: 20px; font-variant-numeric: tabular-nums; }
.heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
p { margin: 0 0 16px; color: var(--el-text-color-secondary); line-height: 1.6; }
.validation { margin-top: 12px; }
</style>
