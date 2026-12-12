<template>
  <el-drawer :model-value="detailVisible" @update:model-value="close" direction="rtl" title="用户画像详情" size="min(960px, 100vw)">
    <el-skeleton v-if="loading" :rows="8" animated />
    <template v-else-if="selected">
      <div class="detail-heading">
        <h2>{{ selected.nickname || selected.username || '用户' }} · {{ selected.userId ?? '暂无' }}</h2>
        <span class="secondary">更新于 {{ dateTime(selected.updatedAt) }}</span>
        <el-button @click="openEdit(selected)">编辑基础资料</el-button>
        <el-popconfirm title="确定删除此账号的行为画像吗？联系人和合作历史会保留。" @confirm="deleteProfile(selected)"><template #reference><el-button type="danger">删除画像</el-button></template></el-popconfirm>
      </div>
      <h3>个人信息与登录活跃</h3>
      <el-descriptions :column="1" border>
        <el-descriptions-item label="昵称">{{ selected.nickname || '暂无' }}</el-descriptions-item>
        <el-descriptions-item label="用户名">{{ selected.username || '暂无' }}</el-descriptions-item>
        <el-descriptions-item label="邮箱">{{ selected.email || '暂无' }} <el-tag v-if="selected.email" size="small" :type="selected.emailVerified ? 'success' : 'info'">{{ selected.emailVerified === true ? '已验证' : selected.emailVerified === false ? '未验证' : '验证状态未知' }}</el-tag></el-descriptions-item>
        <el-descriptions-item label="注册时间">{{ dateTime(selected.registeredAt) }}</el-descriptions-item>
        <el-descriptions-item label="注册来源">{{ selected.registrationSource || '暂无' }}</el-descriptions-item>
        <el-descriptions-item label="最近登录"><UserLoginTime :value="selected.lastLoginTime" /></el-descriptions-item>
      </el-descriptions>
      <p class="secondary">登录信息来自用户账号记录；最近登录不代表最近使用或在线状态。</p>
      <h3>购买与试用</h3>
      <div class="metric-grid">
        <div><span class="metric-label">购买次数</span><UserMetricBadge :value="selected.purchaseCount" /></div>
        <div><span class="metric-label">试用次数</span><UserMetricBadge :value="selected.trialCount" /></div>
        <div><span class="metric-label">套餐持有情况</span><UserMetricBadge kind="bundle" :value="selected.hasBundle" /></div>
      </div>
      <el-descriptions :column="1" border>
        <el-descriptions-item label="最近购买时间">{{ dateTime(selected.lastPurchaseTime) }}</el-descriptions-item>
        <el-descriptions-item label="购买分类"><div class="tags" v-if="categories(selected.purchaseCategories).length"><el-tag v-for="category in categories(selected.purchaseCategories)" :key="category">{{ category }}</el-tag></div><span v-else>暂无</span></el-descriptions-item>
      </el-descriptions>
      <p class="secondary">全量重算按买家邮箱汇总本地成功购买记录（排除退款、赠送、免费、积分兑换及模拟订单）和非测试试用记录；套餐表示曾成功购买，购买次数按购买记录条数统计。</p>
      <h3>设备与基础资料</h3>
      <el-descriptions :column="1" border>
        <el-descriptions-item label="设备名称">{{ selected.watchModelName || (selected.watchModel ? '未知设备' : '暂无') }}</el-descriptions-item>
        <el-descriptions-item label="国家">{{ selected.country || '暂无' }}</el-descriptions-item>
        <el-descriptions-item label="性别">{{ genderLabel(selected.gender) }}</el-descriptions-item>
        <el-descriptions-item label="年龄">{{ selected.age ?? '暂无' }}</el-descriptions-item>
        <el-descriptions-item label="生日">{{ selected.birthday ? formatDate(selected.birthday) : '暂无' }}</el-descriptions-item>
        <el-descriptions-item label="画像创建时间">{{ dateTime(selected.createdAt) }}</el-descriptions-item>
      </el-descriptions>
      <UserContentPreferences v-if="detailVisible" :key="selected.id" :profile-id="selected.id" />
      <UserProfileRecords v-if="detailVisible" :key="selected.id" :email="selected.email" />
    </template>
  </el-drawer>

  <el-dialog v-model="dialogVisible" :title="currentId ? '编辑基础资料' : '新增画像'" width="min(560px, 95vw)">
    <el-alert title="购买、试用和套餐数据由同步维护，编辑基础资料不会修改这些数据。" type="info" :closable="false" show-icon />
    <el-form class="profile-form" :model="form" label-width="110px">
      <el-form-item label="用户 ID" required><el-input v-model="formUserId" :disabled="currentId !== null" placeholder="请输入用户 ID" /></el-form-item>
      <el-form-item label="国家"><el-input v-model="form.country" maxlength="100" /></el-form-item>
      <el-form-item label="设备型号 / 标识"><el-input v-model="form.watchModel" maxlength="100" /></el-form-item>
      <el-form-item label="性别"><el-select v-model="form.gender" placeholder="暂无"><el-option label="男" value="male" /><el-option label="女" value="female" /><el-option label="其他" value="other" /><el-option label="暂无" value="" /></el-select></el-form-item>
      <el-form-item label="年龄"><el-input-number v-model="form.age" :min="0" :max="150" :precision="0" /></el-form-item>
      <el-form-item label="生日"><el-date-picker v-model="form.birthday" type="date" value-format="YYYY-MM-DD" :clearable="false" placeholder="选择生日" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="dialogVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="handleSave">保存</el-button></template>
  </el-dialog>
</template>

<script setup lang="ts">
import UserLoginTime from '@/components/users/UserLoginTime.vue'
import UserMetricBadge from '@/components/users/UserMetricBadge.vue'
import UserContentPreferences from './UserContentPreferences.vue'
import UserProfileRecords from './UserProfileRecords.vue'
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getUserProfile, getUserProfileByUser, deleteUserProfile, createUserProfile, updateUserProfile, type UserProfileVO, type UserProfileUpdateDTO } from '@/api/user-profile'
import { formatDateTime, formatDate } from '@/utils/date'

const saving = ref(false)
const dialogVisible = ref(false)
const detailVisible = ref(false)
const selected = ref<UserProfileVO>()
const currentId = ref<number | null>(null)
const formUserId = ref('')
const form = ref<UserProfileUpdateDTO>({})
const dateTime = (value?: string) => value ? formatDateTime(value) : '暂无'
const genderLabel = (value?: string) => ({ male: '男', female: '女', other: '其他' }[value || ''] || value || '暂无')
const categories = (value?: string): string[] => {
  if (!value?.trim()) return []
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return [...new Set(parsed.filter((item): item is string => typeof item === 'string' && !!item.trim()).map(item => item.trim()))]
    if (typeof parsed === 'string') return [parsed]
    return [value]
  } catch { return value.split(/[,，]/).map(item => item.trim()).filter(Boolean) }
}
const parseUserId = (value: string) => {
  if (!/^\d+$/.test(value.trim())) return undefined
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}
const emit = defineEmits<{ changed: [] }>()
let profileRequestVersion = 0
const openProfileById = async (id: string) => {
  const version = ++profileRequestVersion
  try {
    const res = await getUserProfile(id)
    if (version !== profileRequestVersion) return
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '获取画像失败')
    openDetail(res.data)
  } catch (error) { if (version === profileRequestVersion) ElMessage.error(error instanceof Error ? error.message : '获取画像失败') }
}
const deleteProfile = async (row: UserProfileVO) => {
  try {
    const response = await deleteUserProfile(row.id)
    if (response.code !== 0) throw new Error(response.msg || '删除失败')
    detailVisible.value = false
    ElMessage.success('画像已删除')
    emit('changed')
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '删除失败') }
}
const openDetail = (row: UserProfileVO) => { selected.value = row; detailVisible.value = true }
const openCreate = () => { currentId.value = null; formUserId.value = ''; form.value = {}; dialogVisible.value = true }
const openEdit = (row: UserProfileVO) => {
  currentId.value = row.id
  formUserId.value = row.userId == null ? '' : String(row.userId)
  form.value = { country: row.country, watchModel: row.watchModel, gender: row.gender, age: row.age, birthday: row.birthday ? formatDate(row.birthday) : undefined }
  dialogVisible.value = true
}
const handleSave = async () => {
  const userId = parseUserId(formUserId.value)
  if (!currentId.value && userId === undefined) return ElMessage.warning('请输入有效的用户 ID')
  saving.value = true
  try {
    const res = currentId.value ? await updateUserProfile(currentId.value, { ...form.value }) : await createUserProfile({ ...form.value, userId: userId! })
    if (res.code !== 0) throw new Error(res.msg || '保存失败')
    ElMessage.success('保存成功')
    dialogVisible.value = false
    emit('changed')
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '保存失败') }
  finally { saving.value = false }
}

const loading = ref(false)
const close = () => {
  profileRequestVersion++
  detailVisible.value = false
  loading.value = false
}
const openByUserId = async (value: unknown) => {
  const version = ++profileRequestVersion
  loading.value = false
  detailVisible.value = false
  selected.value = undefined
  if (value == null) return
  const userId = typeof value === 'string' || typeof value === 'number' ? parseUserId(String(value)) : undefined
  if (userId === undefined) return ElMessage.warning('请输入有效的用户 ID')
  detailVisible.value = true
  loading.value = true
  try {
    const res = await getUserProfileByUser(userId)
    if (version !== profileRequestVersion) return
    if (res.code !== 0) throw new Error(res.msg || '获取画像失败')
    if (res.data) {
      openDetail(res.data)
      return
    }
    const created = await createUserProfile({ userId })
    if (version !== profileRequestVersion) return
    if (created.code !== 0 || !created.data) throw new Error(created.msg || '创建画像失败')
    openDetail(created.data)
    ElMessage.success('已为该用户创建画像')
    emit('changed')
  } catch (error) {
    if (version === profileRequestVersion) ElMessage.error(error instanceof Error ? error.message : '获取画像失败')
  } finally {
    if (version === profileRequestVersion) {
      loading.value = false
      if (!selected.value) detailVisible.value = false
    }
  }
}

defineExpose({ openByUserId, openProfileById, openCreate, close })
</script>

<style scoped>
h2 { margin: 0; font-size: 22px; color: var(--el-text-color-primary); }
.secondary { color: var(--el-text-color-secondary); font-size: 13px; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; overflow-wrap: anywhere; }
.tags :deep(.el-tag) { max-width: 100%; height: auto; min-height: 24px; white-space: normal; }
.detail-heading { margin-bottom: 24px; }
.detail-heading h2 { margin-bottom: 8px; }
h3 { font-size: 15px; margin: 24px 0 12px; }
.metric-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; }
.metric-grid > div { padding: 16px; background: var(--el-fill-color-light); border-radius: 8px; }
.metric-grid .metric-label { display: block; color: var(--el-text-color-secondary); font-size: 13px; margin-bottom: 12px; }
.profile-form { margin-top: 20px; }
@media (max-width: 640px) { .metric-grid { grid-template-columns: 1fr; } }
</style>
