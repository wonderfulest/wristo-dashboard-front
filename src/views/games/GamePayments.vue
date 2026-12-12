<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { paymentApi, type GamePayment } from '@/api/games'

const props = defineProps<{ utility?: boolean }>()
const noun = props.utility ? '工具' : '游戏'
const unit = props.utility ? '次' : '局'
const { loadGamePayments, createGameProduct, createGameProducts, updateGamePayments } =
  paymentApi(props.utility ? 'utilities' : 'games')

const open = ref(false)
const busy = ref(false)
const rows = ref<GamePayment[]>([])
const selected = ref<GamePayment[]>([])
const price = ref(1.99)
const timed = ref(!!props.utility)
const limit = ref(props.utility ? 1800 : 5)

function select(items: GamePayment[]) {
  selected.value = items
  if (items.length === 1) {
    const row = items[0]
    price.value = Number(row.price)
    timed.value = Boolean(row.timed)
    limit.value = row.trialLimit
  }
}
async function run(action: typeof loadGamePayments) {
  busy.value = true
  try {
    rows.value = (await action()).data ?? []
    selected.value = []
  } catch {
    ElMessage.error('支付配置请求失败，请刷新后重试')
  } finally {
    busy.value = false
  }
}
async function provision(row?: GamePayment) {
  const scope = row ? `仅为「${row.name}」` : '为所有尚未关联的' + noun
  const result = await ElMessageBox.prompt(
    `${scope}创建 WPay 商品，默认价格为 $1.99${props.utility ? '' : ' 或 $2.99'}。商品归属用户 ID 默认为 1（Wristo Admin · admin@wristo.io）。`,
    row ? '分配应用 ID' : '批量分配应用 ID',
    { inputValue: '1', inputPattern: /^[1-9]\d{0,14}$/, inputErrorMessage: '请填写有效的用户 ID' }
  ).catch(() => null)
  if (!result) return
  const owner = Number(result.value)
  await run(() => row ? createGameProduct(owner, row.gameKey) : createGameProducts(owner))
}
async function save() {
  const keys = selected.value.map(row => row.gameKey)
  if (!keys.length || price.value == null || limit.value == null || (price.value > 0 && price.value < 1.99)) {
    ElMessage.warning('免费请填 0，付费价格至少为 $1.99，请填写试用额度')
    return
  }
  const confirm = await ElMessageBox.confirm(
    `将 ${keys.length} 款${noun}设为 ${price.value ? '$' + price.value : '免费'}，试用 ${limit.value} ${timed.value ? '秒' : unit}。确认保存？`,
    '更新' + noun + '支付设置'
  ).catch(() => false)
  if (confirm) await run(() => updateGamePayments(keys, price.value, timed.value, limit.value))
}
</script>
<template>
  <el-button @click="open=true; run(loadGamePayments)">WPay 支付管理</el-button>
  <el-dialog v-model="open" :title="noun + '支付管理'" width="min(1100px, 95vw)" append-to-body>
    <div v-loading="busy">
      <el-space wrap>
        <el-button :disabled="!rows.some(row => !row.appId)" @click="provision()">批量分配全部缺失的应用 ID</el-button>
        <span>美元价格（0 免费）</span>
        <el-input-number v-model="price" :min="0" :precision="2" :step="1" />
        <el-switch v-model="timed" active-text="秒" :inactive-text="unit" @change="limit = timed ? 1800 : 5" />
        <el-input-number v-model="limit" :min="0" :max="86400" :precision="0" />
        <el-button type="primary" :disabled="!selected.length" @click="save">保存所选（{{ selected.length }}）</el-button>
      </el-space>
      <el-table :data="rows" max-height="55vh" @selection-change="select">
        <el-table-column type="selection" :selectable="(row: GamePayment) => !!row.appId" />
        <el-table-column :label="noun" prop="name" min-width="155" />
        <el-table-column label="应用 ID" min-width="100">
          <template #default="{ row }">
            <span v-if="row.appId">{{ row.appId }}</span>
            <el-button v-else link type="primary" @click="provision(row)">单独分配</el-button>
          </template>
        </el-table-column>
        <el-table-column label="价格"><template #default="{row}">{{ !row.appId ? '待分配' : Number(row.price) ? '$'+row.price : '免费' }}</template></el-table-column>
        <el-table-column label="试用"><template #default="{row}">{{ row.trialLimit }} {{ row.timed ? '秒' : unit }}</template></el-table-column>
        <el-table-column label="成功订单" prop="orders" />
        <el-table-column label="美元收益" prop="usdEarnings" />
        <el-table-column label="激活设备" prop="activated" />
        <el-table-column label="设备激活率" width="110"><template #default="{row}">{{ row.devices ? (100*row.activated/row.devices).toFixed(1)+'%' : '—' }}</template></el-table-column>
      </el-table>
      <small>设备激活率按当前保留的试用记录计算，含恢复购买的设备。</small>
    </div>
  </el-dialog>
</template>
