<template>
  <div class="promoter-coupons-container">
    <div class="header">

      <ListSearchPanel>
        <div class="list-search-field list-search-field--wide">
          <span class="list-search-label">口令（支持模糊匹配）</span>
          <el-input aria-label="口令（支持模糊匹配）"
            v-model="couponCodeLike"
            placeholder="口令（支持模糊匹配）"
            clearable
            style="width: 220px"
            @keyup.enter.native="handleSearch"
          />
        </div>
        <div class="list-search-field list-search-field--wide">
          <span class="list-search-label">推广员 ID</span>
          <el-input aria-label="推广员 ID"
            v-model="promoterIdInput"
            placeholder="推广员 ID"
            clearable
            style="width: 160px"
            @keyup.enter.native="handleSearch"
          />
        </div>
        <div class="list-search-field">
          <span class="list-search-label">状态</span>
          <el-select aria-label="状态" v-model="status" placeholder="状态" clearable style="width: 160px" @change="handleSearch">
            <el-option label="全部" :value="undefined" />
            <el-option label="启用" :value="1" />
            <el-option label="禁用" :value="0" />
          </el-select>
        </div>
        <template #query>
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="handleReset">重置</el-button>
        </template>
        <template #actions>
          <el-button type="success" @click="openCreateDialog">新建口令</el-button>
        </template>
      </ListSearchPanel>
    </div>

    <el-table :data="pageData.list" style="width: 100%" v-loading="loading">
      <TableActionColumn>
        <template #default="{ row }">
          <el-button type="primary" link @click="openEditDialog(row.id)">编辑</el-button>
          <el-button type="danger" link @click="handleDelete(row.id)">删除</el-button>
        </template>
      </TableActionColumn>

      <el-table-column prop="id" label="ID" width="100" />
      <el-table-column prop="couponCode" label="口令" min-width="200" show-overflow-tooltip />
      <el-table-column prop="promoterId" label="推广员ID" width="120" />
      <el-table-column prop="discountType" label="折扣类型" width="120" />
      <el-table-column prop="discountValue" label="折扣值" width="120" />
      <el-table-column prop="commissionRate" label="佣金比例" width="120">
        <template #default="{ row }">{{ row.commissionRate }}%</template>
      </el-table-column>
      <el-table-column prop="maxUse" label="最大使用次数" width="140" />
      <el-table-column prop="usedCount" label="已使用次数" width="120" />
      <el-table-column prop="status" label="状态" width="120">
        <template #default="{ row }">{{ row.status === 1 ? '启用' : row.status === 0 ? '禁用' : '-' }}</template>
      </el-table-column>
      <el-table-column prop="expireAt" label="到期时间" width="180">
        <template #default="{ row }">{{ fmtDate(row.expireAt) }}</template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" width="180">
        <template #default="{ row }">{{ fmtDate(row.createdAt) }}</template>
      </el-table-column>
    </el-table>

    <div class="pagination">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="pageData.total"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>

    <el-dialog v-model="editDialogVisible" :title="isCreate ? '新建推广口令' : '编辑推广口令'" width="800px">
      <div v-loading="editLoading">
        <el-form :model="editForm" label-width="100px">
          <el-form-item label="口令" required>
            <el-input v-model="editForm.couponCode" maxlength="32" placeholder="输入或生成推广口令">
              <template #append>
                <el-input-number
                  v-model="generateLength"
                  :min="2"
                  :max="16"
                  :step="1"
                  size="small"
                  controls-position="right"
                  style="width: 90px; margin-right: 4px"
                />
                <el-button
                  type="primary"
                  size="small"
                  :loading="generateLoading"
                  @click.stop="handleGenerateCode"
                >
                  随机
                </el-button>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item label="描述">
            <el-input v-model="editForm.description" type="textarea" :rows="2" maxlength="32" />
          </el-form-item>
          <el-form-item label="推广员账号" required>
            <UserSelect v-model="editForm.promoterUserId" :role-authorities="['ROLE_PROMOTER']" placeholder="搜索推广员账号" />
          </el-form-item>
          <el-form-item label="折扣类型" required>
            <el-select v-model="editForm.discountType" placeholder="折扣类型" disabled style="width: 200px">
              <el-option
                v-for="opt in discountTypeOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="折扣值" required>
            <el-input-number
              v-model="editForm.discountValue"
              :min="0"
              :step="0.01"
              style="width: 200px"
              disabled
            />
            <span style="margin-left: 8px">%</span>
          </el-form-item>
          <el-form-item label="佣金比例" required>
            <el-input-number
              v-model="editForm.commissionRate"
              :min="0"
              :max="100"
              :step="0.01"
              style="width: 200px"
              disabled
            />
            <span style="margin-left: 8px">%</span>
          </el-form-item>
          <el-form-item label="最大使用次数">
            <el-input-number v-model="editForm.maxUse" :min="1" :step="1" style="width: 200px" />
          </el-form-item>

          <el-form-item label="Paddle 折扣ID">
            <el-input disabled v-model="editForm.paddleDiscountId" />
          </el-form-item>
          <el-form-item label="到期时间">
            <el-date-picker
              v-model="editForm.expireAt"
              type="datetime"
              placeholder="请选择到期时间"
              format="YYYY-MM-DD HH:mm:ss"
              style="width: 260px"
            />
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="editForm.status" placeholder="请选择">
              <el-option label="启用" :value="1" />
              <el-option label="禁用" :value="0" />
            </el-select>
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="editDialogVisible = false">取 消</el-button>
        <el-button type="primary" :loading="saveLoading" :disabled="editLoading || generateLoading" @click="handleSave">保 存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { PageResponse } from '@/types/api'
import type {
  PromoterCouponVO,
  PromoterCouponQueryDTO,
  PromoterCouponCreateDTO,
  PromoterCouponUpdateDTO,
} from '@/types/promoter-coupon'
import {
  fetchPromoterCouponPage,
  getPromoterCouponById,
  createPromoterCoupon,
  updatePromoterCoupon,
  deletePromoterCoupon,
  generateCouponCode,
} from '@/api/promoter-coupon'
import UserSelect from '@/components/users/UserSelect.vue'

const loading = ref(false)

const couponCodeLike = ref('')
const promoterIdInput = ref('')
const status = ref<number | undefined>(undefined)

const currentPage = ref(1)
const pageSize = ref(20)

const pageData = reactive<PageResponse<PromoterCouponVO>>({
  pageNum: 1,
  pageSize: 20,
  total: 0,
  pages: 0,
  list: [],
})

const DEFAULT_DISCOUNT_TYPE = 'PERCENT'
const DEFAULT_DISCOUNT_VALUE = 10
// API and promoter_coupon.commission_rate store percentage points.
const DEFAULT_COMMISSION_RATE = 30

const discountTypeOptions = [
  { label: '百分比折扣（PERCENT）', value: DEFAULT_DISCOUNT_TYPE },
]

const fmtDate = (v?: string) => {
  if (!v) return '-'
  const d = new Date(v)
  return isNaN(d.getTime()) ? '-' : d.toLocaleString('zh-CN')
}

const parsePromoterId = (v: string): number | null => {
  const s = v.trim()
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const buildDto = (pageNum: number): PromoterCouponQueryDTO => {
  return {
    pageNum,
    pageSize: pageSize.value,
    couponCodeLike: couponCodeLike.value.trim() || null,
    promoterId: parsePromoterId(promoterIdInput.value),
    status: status.value ?? null,
    orderBy: 'id:desc',
  }
}

let queryRevision = 0
const load = async (pageNum = 1) => {
  const revision = ++queryRevision
  try {
    loading.value = true
    const res = await fetchPromoterCouponPage(buildDto(pageNum))
    if (revision !== queryRevision) return
    if (res.code === 0 && res.data) {
      pageData.pageNum = res.data.pageNum
      pageData.pageSize = res.data.pageSize
      pageData.total = res.data.total
      pageData.pages = res.data.pages
      pageData.list = res.data.list
      currentPage.value = res.data.pageNum
      pageSize.value = res.data.pageSize
    } else {
      pageData.list = []
      pageData.total = 0
      pageData.pages = 0
    }
  } catch (e: any) {
    if (revision !== queryRevision) return
    pageData.list = []
    pageData.total = 0
    pageData.pages = 0
    ElMessage.error(e?.msg || e?.message || '加载失败')
  } finally {
    if (revision === queryRevision) loading.value = false
  }
}

const handleSearch = () => {
  currentPage.value = 1
  load(1)
}

const handleReset = () => {
  couponCodeLike.value = ''
  promoterIdInput.value = ''
  status.value = undefined
  currentPage.value = 1
  load(1)
}

const handleSizeChange = (size: number) => {
  pageSize.value = size
  currentPage.value = 1
  load(1)
}

const handleCurrentChange = (page: number) => {
  currentPage.value = page
  load(page)
}

const generateLength = ref(4)
const generateLoading = ref(false)
let editRevision = 0

const handleGenerateCode = async () => {
  if (generateLoading.value || saveLoading.value || editLoading.value) return
  const revision = editRevision
  const originalCode = editForm.couponCode
  const len = generateLength.value || 4
  try {
    generateLoading.value = true
    const res = await generateCouponCode(len)
    if (revision !== editRevision || editForm.couponCode !== originalCode || !editDialogVisible.value) return
    if (res.code === 0 && typeof res.data === 'string') {
      editForm.couponCode = res.data
    } else {
      ElMessage.error(res.msg || '生成口令失败')
    }
  } catch (e: any) {
    if (revision === editRevision) ElMessage.error(e?.msg || e?.message || '生成口令失败')
  } finally {
    if (revision === editRevision) generateLoading.value = false
  }
}

const editDialogVisible = ref(false)
const isCreate = ref(true)
const editLoading = ref(false)
const saveLoading = ref(false)

const blankForm = () => ({
  id: undefined as number | undefined,
  couponCode: '',
  promoterUserId: undefined as number | undefined,
  discountType: DEFAULT_DISCOUNT_TYPE,
  discountValue: DEFAULT_DISCOUNT_VALUE,
  description: '',
  paddleDiscountId: '',
  commissionRate: DEFAULT_COMMISSION_RATE,
  maxUse: 100000 as number | null,
  status: 1,
  expireAt: null as Date | null,
})
const editForm = reactive(blankForm())
let original: PromoterCouponVO | undefined

watch(
  () => editForm.couponCode,
  (val, oldVal) => {
    if (!isCreate.value) return
    const prefix = 'Promoter coupon '
    if (!editForm.description || editForm.description === prefix + oldVal) {
      editForm.description = val && val.length + prefix.length <= 32 ? prefix + val : ''
    }
  },
)

const beginEdit = (creating: boolean) => {
  editRevision++
  original = undefined
  isCreate.value = creating
  editLoading.value = !creating
  generateLoading.value = false
  saveLoading.value = false
  Object.assign(editForm, blankForm())
  editDialogVisible.value = true
  return editRevision
}

const openCreateDialog = () => beginEdit(true)

const openEditDialog = async (id: number) => {
  const revision = beginEdit(false)
  try {
    const res = await getPromoterCouponById(id)
    if (revision !== editRevision || !editDialogVisible.value) return
    if (res.code !== 0 || res.data?.id !== id) throw new Error(res.msg || '找不到推广口令')
    original = res.data
    Object.assign(editForm, {
      id,
      couponCode: original.couponCode,
      promoterUserId: original.promoterUserId,
      discountType: original.discountType,
      discountValue: original.discountValue,
      description: original.description || '',
      paddleDiscountId: original.paddleDiscountId || '',
      commissionRate: original.commissionRate,
      maxUse: original.maxUse ?? null,
      status: original.status ?? 1,
      expireAt: original.expireAt ? new Date(original.expireAt) : null,
    })
  } catch (e: any) {
    if (revision !== editRevision) return
    editDialogVisible.value = false
    ElMessage.error(e?.msg || e?.message || '加载口令详情失败')
  } finally {
    if (revision === editRevision) editLoading.value = false
  }
}

const handleSave = async () => {
  if (saveLoading.value || editLoading.value || generateLoading.value || !editDialogVisible.value) return
  const couponCode = editForm.couponCode.trim()
  if (!/^[a-zA-Z0-9]{1,32}$/.test(couponCode)) {
    ElMessage.warning('口令应为 1 至 32 位字母或数字')
    return
  }
  const promoterUserId = editForm.promoterUserId
  if (!promoterUserId) {
    ElMessage.warning('请选择推广员账号')
    return
  }
  const revision = editRevision
  const creating = isCreate.value
  try {
    saveLoading.value = true
    const description = editForm.description.trim()
    const expireAt = editForm.expireAt?.toISOString()
    const { maxUse, status } = editForm
    if (creating) {
      const dto: PromoterCouponCreateDTO = {
        couponCode, promoterUserId, description: description || null,
        discountType: DEFAULT_DISCOUNT_TYPE,
        discountValue: DEFAULT_DISCOUNT_VALUE,
        commissionRate: DEFAULT_COMMISSION_RATE,
        maxUse, status, expireAt,
      }
      const res = await createPromoterCoupon(dto)
      if (res.code !== 0) throw new Error(res.msg || '新建失败')
    } else {
      if (!original || original.id !== editForm.id) return
      const dto: PromoterCouponUpdateDTO = { id: original.id }
      if (couponCode !== original.couponCode) dto.couponCode = couponCode
      if (promoterUserId !== original.promoterUserId) dto.promoterUserId = promoterUserId
      if (description !== (original.description || '').trim()) dto.description = description
      if (maxUse !== (original.maxUse ?? null)) {
        if (maxUse == null) {
          ElMessage.warning('请填写最大使用次数')
          return
        }
        dto.maxUse = maxUse
      }
      if (status !== original.status) dto.status = status
      if (expireAt && Date.parse(expireAt) !== Date.parse(original.expireAt || '')) dto.expireAt = expireAt
      if (!expireAt && original.expireAt) dto.clearExpireAt = true
      if (Object.keys(dto).length === 1) {
        editDialogVisible.value = false
        return
      }
      const res = await updatePromoterCoupon(dto)
      if (res.code !== 0) throw new Error(res.msg || '更新失败')
    }
    if (revision === editRevision) {
      ElMessage.success(creating ? '新建成功' : '更新成功')
      editDialogVisible.value = false
    }
    await load(currentPage.value)
  } catch (e: any) {
    if (revision === editRevision) ElMessage.error(e?.msg || e?.message || '保存失败')
  } finally {
    if (revision === editRevision) saveLoading.value = false
  }
}

const handleDelete = async (id: number) => {
  try {
    await ElMessageBox.confirm(`确认删除口令 ID ${id} 吗？`, '确认', { type: 'warning' })
    const res = await deletePromoterCoupon(id)
    if (res.code === 0) {
      ElMessage.success('删除成功')
      await load(currentPage.value)
    }
  } catch (e: any) {
    if (e !== 'cancel') ElMessage.error(e?.msg || e?.message || '删除失败')
  }
}

onMounted(() => load(1))
</script>

<style scoped lang="scss">
.promoter-coupons-container {
  padding: 24px;
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.header {
  margin-bottom: 16px;

  h2 {
    margin: 0 0 10px;
    font-size: 20px;
    font-weight: 600;
  }
}

.filters {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
