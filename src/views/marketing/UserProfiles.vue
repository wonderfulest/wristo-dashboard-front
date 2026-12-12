<template>
  <div class="user-profiles-page">
    <MarketingWorkflowNav />
    <div class="page-header">
      <div>
        <h2>用户画像</h2>
        <p>管理用户与外部联系人资料、社交来源和合作跟进，查看已关联账号的消费与设备画像。</p>
      </div>
      <div>
        <el-button :loading="refreshing" :disabled="refreshing" @click="handleRefresh">刷新全部画像</el-button>
        <el-button type="primary" @click="openCreate">新增画像</el-button>
      </div>
    </div>

    <el-alert v-if="refreshMessage" :title="refreshMessage" :type="refreshFailed ? 'warning' : 'success'" :closable="false" show-icon />
    <MarketingContacts ref="contacts" @open-profile="openProfileById" />

    <el-drawer v-model="detailVisible" title="用户画像详情" size="min(960px, 100vw)">
      <template v-if="selected">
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
          <el-descriptions-item label="最近登录">{{ dateTime(selected.lastLoginTime) }} · {{ loginRecency(selected.lastLoginTime) }}</el-descriptions-item>
        </el-descriptions>
        <p class="secondary">登录信息来自用户账号记录；最近登录不代表最近使用或在线状态。</p>
        <h3>购买与试用</h3>
        <div class="metric-grid">
          <div><span>购买次数</span><strong>{{ selected.purchaseCount ?? '暂无' }}</strong></div>
          <div><span>试用次数</span><strong>{{ selected.trialCount ?? '暂无' }}</strong></div>
          <div><span>套餐持有情况</span><strong>{{ bundleLabel(selected.hasBundle) }}</strong></div>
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
  </div>
</template>

<script setup lang="ts">
import UserContentPreferences from './components/UserContentPreferences.vue'
import UserProfileRecords from './components/UserProfileRecords.vue'
import { loginRecency } from './components/userProfileDisplay.mjs'
import MarketingWorkflowNav from './components/MarketingWorkflowNav.vue'
import MarketingContacts from './components/MarketingContacts.vue'
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { refreshAllUserProfiles, getUserProfile, getUserProfileByUser, deleteUserProfile, createUserProfile, updateUserProfile, type UserProfileVO, type UserProfileUpdateDTO } from '@/api/user-profile'
import { formatDateTime, formatDate } from '@/utils/date'

const refreshing = ref(false)
const refreshMessage = ref('')
const refreshFailed = ref(false)
const handleRefresh = async () => {
  if (refreshing.value) return
  try {
    await ElMessageBox.confirm('将重算全部用户的购买、试用和套餐统计，并补齐缺失画像；当前筛选不限制重算范围，基础资料保持不变。', '刷新全部画像', { confirmButtonText: '开始重算', cancelButtonText: '取消', type: 'warning' })
  } catch { return }
  refreshing.value = true
  refreshMessage.value = ''
  refreshFailed.value = false
  try {
    const res = await refreshAllUserProfiles()
    if (res.code !== 0 || !res.data) throw new Error(res.msg || '画像重算失败')
    refreshMessage.value = `重算完成：${res.data.processed} 条画像，完成于 ${formatDateTime(res.data.completedAt)}`
    detailVisible.value = false
    await fetchPage()
  } catch (error) {
    refreshFailed.value = true
    refreshMessage.value = `${error instanceof Error ? error.message : '画像重算请求失败'}。若连接中断，服务端可能仍在处理，请稍后查询确认。`
  } finally { refreshing.value = false }
}
const contacts = ref<InstanceType<typeof MarketingContacts>>()
const saving = ref(false)
const dialogVisible = ref(false)
const detailVisible = ref(false)
const selected = ref<UserProfileVO>()
const currentId = ref<number | null>(null)
const formUserId = ref('')
const form = ref<UserProfileUpdateDTO>({})
const dateTime = (value?: string) => value ? formatDateTime(value) : '暂无'
const bundleLabel = (value?: number) => value === 1 ? '持有套餐' : value === 0 ? '未持有套餐' : '暂无'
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
const fetchPage = async () => { await contacts.value?.reload() }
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
    await fetchPage()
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
    await fetchPage()
  } catch (error) { ElMessage.error(error instanceof Error ? error.message : '保存失败') }
  finally { saving.value = false }
}

const route = useRoute()
watch(() => route.query.userId, async (value) => {
  const version = ++profileRequestVersion
  detailVisible.value = false
  selected.value = undefined
  if (value == null) return
  const userId = typeof value === 'string' ? parseUserId(value) : undefined
  if (userId === undefined) return ElMessage.warning('请输入有效的用户 ID')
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
    await fetchPage()
  } catch (error) {
    if (version === profileRequestVersion) ElMessage.error(error instanceof Error ? error.message : '获取画像失败')
  }
}, { immediate: true })
</script>

<style scoped>
.user-profiles-page { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
h2 { margin: 0; font-size: 22px; color: var(--el-text-color-primary); }
.page-header p, .secondary { color: var(--el-text-color-secondary); font-size: 13px; }
.page-header p { margin: 8px 0 0; }
.list-caption { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; color: var(--el-text-color-secondary); font-size: 13px; }
.list-caption strong { color: var(--el-text-color-primary); }
.tags { display: flex; flex-wrap: wrap; gap: 6px; overflow-wrap: anywhere; }
.tags :deep(.el-tag) { max-width: 100%; height: auto; min-height: 24px; white-space: normal; }
.pagination-bar { display: flex; justify-content: flex-end; overflow-x: auto; }
.detail-heading { margin-bottom: 24px; }
.detail-heading h2 { margin-bottom: 8px; }
h3 { font-size: 15px; margin: 24px 0 12px; }
.metric-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 16px; }
.metric-grid > div { padding: 16px; background: var(--el-fill-color-light); border-radius: 8px; }
.metric-grid span { display: block; color: var(--el-text-color-secondary); font-size: 13px; margin-bottom: 12px; }
.metric-grid strong { font-size: 22px; }
.account-cell { display: flex; align-items: center; gap: 10px; }
.account-cell > div { min-width: 0; overflow-wrap: anywhere; }
.account-cell .el-avatar { flex-shrink: 0; }
.profile-form { margin-top: 20px; }
@media (max-width: 640px) { .metric-grid { grid-template-columns: 1fr; } }
</style>
