<template>
  <div class="user-management-page">
    <div class="page-header">
      <el-button type="success" @click="handleAdd">注册邮箱账号</el-button>
      <el-button @click="router.push('/dashboard/users')">用户统计</el-button>
    </div>
    <el-alert v-if="route.query.overview === '1'" class="overview-filter" type="info" :closable="false" show-icon>
      <template #title>来自用户统计：{{ overviewLabel }}（排除已删除账号）</template>
      <p>当前列表沿用概览筛选条件；账号状态和最后登录时间可能随后更新。点击重置可清除全部筛选。</p>
      <details><summary>查看筛选条件</summary><ul><li v-for="filter in overviewFilterDescriptions" :key="filter">{{ filter }}</li></ul></details>
    </el-alert>
    <ListSearchPanel>
      <div class="list-search-field">
        <span class="list-search-label">用户 ID</span>
        <el-input
          v-model="searchUserIdText"
          aria-label="用户 ID"
          placeholder="输入用户 ID 精确搜索"
          inputmode="numeric"
          clearable
          @input="searchUserId = undefined"
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
      </div>
      <div class="list-search-field">
        <span class="list-search-label">用户</span>
        <UserSelect aria-label="用户" v-model="searchUserId" placeholder="按用户搜索" @change="handleUserChange" />
      </div>
      <div class="list-search-field">
        <span class="list-search-label">角色</span>
        <el-select aria-label="角色" v-model="query.roleId" clearable filterable placeholder="按角色筛选" style="width: 220px; margin-right: 12px;">
          <el-option v-for="role in roleOptions" :key="role.id" :label="role.roleName" :value="role.id" />
        </el-select>
      </div>
      <div class="list-search-field">
        <span class="list-search-label">系统禁用</span>
        <el-select
          v-model="query.status"
          aria-label="系统禁用"
          clearable
          placeholder="全部状态"
          @clear="query.status = undefined"
        >
          <el-option label="未禁用" :value="1" />
          <el-option label="已禁用" :value="0" />
        </el-select>
      </div>
      <template #query>
        <el-button type="primary" @click="handleSearch">查询</el-button>
        <el-button @click="handleReset">重置</el-button>
      </template>
    </ListSearchPanel>
    <div class="stats-panel">
      <div class="stat-item">
        <div class="stat-label">系统用户</div>
        <div class="stat-value">{{ formatCount(userStats.totalUsers) }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">有邮箱</div>
        <div class="stat-value">{{ formatCount(userStats.emailUsers) }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">有 Google 账号</div>
        <div class="stat-value">{{ formatCount(userStats.googleUsers) }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">苹果绑定用户</div>
        <div class="stat-value">{{ formatCount(userStats.appleUsers) }}</div>
      </div>
      <div class="stat-item">
        <div class="stat-label">微信绑定用户</div>
        <div class="stat-value">{{ formatCount(userStats.wechatUsers) }}</div>
      </div>
    </div>
    <ListToolbar title="用户" :preferences="prefs" :columns="columns" :total="total" :loading="loading"
 :filters="savedFilters" :allow-save="route.query.overview !== '1'" @apply="applyFilters" @refresh="fetchUsers">
<el-button text @click="applyFilters({status:1})" v-if="route.query.overview !== '1'">未禁用</el-button>
<el-button text @click="applyFilters({status:0})" v-if="route.query.overview !== '1'">已禁用</el-button>
</ListToolbar>
<UserProfileDrawer ref="profileDrawer" />
<el-drawer title="用户详情" :model-value="!!detail" size="min(620px,100vw)" @close="detail=undefined">
<UserSummary v-if="detail" :user="detail" :roles="roleFormatter(detail)" :source="registrationSourceLabels[detail.registrationSource||'']" :method="registrationMethodLabels[detail.registrationMethod||'']"/>
</el-drawer>
<div class="table-scroll" role="region" aria-label="用户列表表格，可横向滚动" tabindex="0">
    <el-table :data="users" :size="prefs.density" :data-density="prefs.density" style="width: 100%" v-loading="loading" :default-sort="defaultSort" @sort-change="handleSortChange">
      <TableActionColumn>
        <template #default="scope">
          <el-button size="small" @click="profileDrawer?.openByUserId(scope.row.id)">打开画像</el-button>
          <el-button size="small" :disabled="scope.row.isDeleted === '1'" @click="handleEdit(scope.row)">编辑</el-button>
        </template>
      </TableActionColumn>

      <el-table-column prop="id" label="ID" width="106" sortable="custom"><template #default="{row}"><el-button link type="primary" title="用户详情" @click="detail=row">{{row.id}}</el-button></template></el-table-column>
      <el-table-column prop="username" label="用户名" v-if="visibleColumn('用户名')" width="180" sortable="custom" />
      <el-table-column prop="nickname" label="昵称" v-if="visibleColumn('昵称')" width="180" sortable="custom" />
      <el-table-column prop="email" label="邮箱" v-if="visibleColumn('邮箱')" min-width="280" sortable="custom">
        <template #default="{ row }">
          <template v-if="row.email">
            {{ row.email }}
            <el-tag size="small" :type="row.emailVerified ? 'success' : 'info'">
              {{ row.emailVerified == null ? '状态未知' : row.emailVerified ? '已验证' : '未验证' }}
            </el-tag>
          </template>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column label="登录标签" v-if="visibleColumn('登录标签')" min-width="200">
        <template #default="{ row }">
          <div class="login-tags">
            <el-tag v-if="row.iosAppLoggedIn" size="small">ios</el-tag>
            <el-tag v-if="row.androidAppLoggedIn" size="small" type="success">android</el-tag>
            <span v-if="!row.iosAppLoggedIn && !row.androidAppLoggedIn">—</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="purchasedAppCount" label="购买应用数量" v-if="visibleColumn('购买应用数量')" width="174" align="right">
        <template #header><el-tooltip content="按当前邮箱匹配买家，订单已记录买家账号时需同时匹配。按应用去重，排除退款和套装订单。">购买应用数量</el-tooltip></template>
        <template #default="{ row }"><UserMetricBadge :value="row.purchasedAppCount" />
          <el-button v-if="row.purchasedAppCount > 0" link type="primary" style="margin-left:8px"
            :disabled="normalizeStatus(row.status) !== 1 || String(row.isDeleted) === '1' || !row.email || !row.emailVerified"
            @click="upgrade?.open(row.id)">{{ row.premium?.active ? '升级记录' : '升级优惠' }}</el-button></template>
      </el-table-column>
      <el-table-column prop="activationCount" label="激活数量" v-if="visibleColumn('激活数量')" width="120" align="right">
        <template #header><el-tooltip content="累计激活记录数（含历史记录），排除测试记录；同一应用可有多条记录">激活数量</el-tooltip></template>
        <template #default="{ row }"><UserMetricBadge :value="row.activationCount" /></template>
      </el-table-column>
      <el-table-column prop="createdAt" label="注册时间（北京时间）" v-if="visibleColumn('注册时间（北京时间）')" width="210" sortable="custom">
        <template #default="{ row }">{{ formatUserManagementTime(row.createdAt, 'beijing') }}</template>
      </el-table-column>
      <el-table-column prop="lastLoginTime" label="最后登录（北京时间）" v-if="visibleColumn('最后登录（北京时间）')" width="210" sortable="custom">
        <template #default="{ row }"><UserLoginTime :value="row.lastLoginTime" /></template>
      </el-table-column>
      <el-table-column label="注册入口" v-if="visibleColumn('注册入口')" width="150">
        <template #default="{ row }">{{ registrationSourceLabels[row.registrationSource] || '未知' }}</template>
      </el-table-column>
      <el-table-column label="注册方式" v-if="visibleColumn('注册方式')" width="120">
        <template #default="{ row }">{{ registrationMethodLabels[row.registrationMethod] || '未知' }}</template>
      </el-table-column>
      <el-table-column prop="roles" label="角色" v-if="visibleColumn('角色')" :formatter="roleFormatter" />
      <el-table-column label="会员身份" v-if="visibleColumn('会员身份')" min-width="180">
        <template #default="{ row }">
          <template v-if="row.premium?.active">
            <el-tag type="warning">Wristo Premium</el-tag>
            <div>{{ row.premium.lifetime ? '终身会员' : `有效期至（北京时间）${formatUserManagementTime(row.premium.expiresAt).slice(0, 10)}` }}</div>
          </template>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column label="系统禁用" v-if="visibleColumn('系统禁用')" width="110">
        <template #default="{ row }">
          <el-tag :type="normalizeStatus(row.status) === 1 ? 'success' : 'danger'">{{ normalizeStatus(row.status) === 1 ? '未禁用' : normalizeStatus(row.status) === 0 ? '已禁用' : '未知' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="用户删除" v-if="visibleColumn('用户删除')" width="110">
        <template #default="{ row }">
          <el-tag :type="row.isDeleted === '1' ? 'danger' : 'info'">{{ row.isDeleted === '1' ? '已删除' : row.isDeleted === '0' ? '未删除' : '未知' }}</el-tag>
        </template>
      </el-table-column>
    </el-table>
    </div>
    <BundleUpgradeDialog ref="upgrade" />
    <div class="pagination-bar">
      <el-pagination
        background
        layout="total, sizes, prev, pager, next, jumper"
        :current-page="query.pageNum"
        :page-size="query.pageSize"
        :total="total"
        :page-sizes="[10, 20, 50, 100]"
        @current-change="handlePageChange"
        @size-change="handleSizeChange"
      />
    </div>
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑用户' : '注册邮箱账号'">
      <el-form :model="currentUser" label-width="80px">
        <el-form-item v-if="isEdit" label="ID">
          <el-input v-model="currentUser.id" />
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model="currentUser.username" />
        </el-form-item>
        <el-form-item label="昵称">
          <el-input v-model="currentUser.nickname" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model="currentUser.email" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="rolesInput" multiple filterable placeholder="请选择角色">
            <el-option v-for="role in roleOptions" :key="role.roleCode" :label="role.roleName" :value="role.roleCode" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="isEdit" label="AI 生成">
          <div>
            <el-switch v-model="currentUser.aiGenerationEnabled" active-text="开启" inactive-text="关闭" />
            <p class="ai-setting-hint">关闭后，该用户的 Studio 将隐藏 AI 生成入口。开启仍受全局总开关控制。</p>
          </div>
        </el-form-item>
        <el-form-item v-if="isEdit" label="系统禁用">
          <el-select v-model="currentUser.status">
            <el-option label="未禁用" :value="1" />
            <el-option label="已禁用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="isEdit" label="用户删除">
          <span>{{ currentUser.isDeleted === '1' ? '已删除' : '未删除' }}（由用户主动注销产生，不可手动修改）</span>
        </el-form-item>
        <el-form-item v-if="!isEdit" label="密码">
          <el-input v-model="password" type="password" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import ListToolbar from '@/components/common/ListToolbar.vue'
import {useListView} from '@/composables/useListView'
import UserSummary from '@/components/users/UserSummary.vue'
import UserProfileDrawer from './marketing/components/UserProfileDrawer.vue'
const profileDrawer = ref<InstanceType<typeof UserProfileDrawer>>()
const detail=ref<UserInfo>()
const {prefs,columns,visible:visibleColumn}=useListView('users',['用户名', '昵称', '邮箱', '登录标签', '购买应用数量', '激活数量', '注册时间（北京时间）', '最后登录（北京时间）', '注册入口', '注册方式', '角色', '会员身份', '系统禁用', '用户删除'])

import BundleUpgradeDialog from '@/components/users/BundleUpgradeDialog.vue'
import UserLoginTime from '@/components/users/UserLoginTime.vue'
import UserMetricBadge from '@/components/users/UserMetricBadge.vue'
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { ref, onMounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { pageUsers, registerEmailAccount, updateUser, getUserStats } from '@/api/user'
import { getRoleList } from '@/api/role'
import type { UserInfo, RoleInfo } from '@/types/api'
import type { UserStats, UserUpdateDTO } from '@/types/user'
import type { AdminEmailAccountCreateDTO } from '@/types/user'
import type { UserPageQueryDTO } from '@/api/user'
import UserSelect from '@/components/users/UserSelect.vue'
import { registrationSourceLabels, registrationMethodLabels, parseOverviewFilters } from '@/components/users/userOverview.mjs'

import { formatUserManagementTime } from '@/utils/userManagementTime'

const route = useRoute(), router = useRouter()
const overviewLabel = computed(() => typeof route.query.overviewLabel === 'string' ? route.query.overviewLabel : '用户明细')
const upgrade = ref<InstanceType<typeof BundleUpgradeDialog>>()
const overviewFilterDescriptions = computed(() => {
  const f = parseOverviewFilters(route.query)
  return [
    f.createdFrom && `注册时间 ≥ ${formatUserManagementTime(f.createdFrom, 'utc')} 北京时间`, f.createdBefore && `注册时间 < ${formatUserManagementTime(f.createdBefore, 'utc')} 北京时间`,
    f.loginFrom && `最后登录 ≥ ${formatUserManagementTime(f.loginFrom, 'utc')} 北京时间`, f.loginBefore && `最后登录 < ${formatUserManagementTime(f.loginBefore, 'utc')} 北京时间`,
    f.registrationSource && `注册入口：${registrationSourceLabels[f.registrationSource] || f.registrationSource}`,
    f.registrationMethod && `注册方式：${registrationMethodLabels[f.registrationMethod] || f.registrationMethod}`,
    f.status != null && `账号状态：${f.status === 1 ? '正常' : '禁用'}`,
    f.emailVerified != null && `邮箱${f.emailVerified ? '已验证' : '未验证'}`,
    f.neverLoggedIn && '无登录记录', f.noRole && '未分配角色', f.roleId && `角色 ID：${f.roleId}`,
  ].filter((value): value is string => typeof value === 'string' && value.length > 0)
})
const users = ref<UserInfo[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const isEdit = ref(false)
const currentUser = ref<Partial<UserInfo>>({})
const rolesInput = ref<string[]>([])
const password = ref('')
const roleOptions = ref<RoleInfo[]>([])
const total = ref(0)
const userStats = ref<UserStats>({
  totalUsers: 0,
  emailUsers: 0,
  googleUsers: 0,
  appleUsers: 0,
  wechatUsers: 0,
})
const defaultSort = ref<{ prop: string; order: 'ascending' | 'descending' }>({ prop: 'id', order: 'descending' })

const query = ref<UserPageQueryDTO>({
  pageNum: 1,
  pageSize: prefs.size,
  userId: undefined,
  username: undefined,
  roleId: undefined,
  email: undefined,
  orderBy: 'id desc',
  ...parseOverviewFilters(route.query),
})

const searchUserId = ref<number | undefined>(undefined)
const searchUserIdText = ref('')

const formatCount = (value?: number) => typeof value === 'number' ? value.toLocaleString() : '-'

const savedFilters=computed(()=>({status:query.value.status,role:query.value.roleId,id:searchUserIdText.value.trim()||String(searchUserId.value||'')}))
function applyFilters(f:Record<string,unknown>){
  query.value.status=f.status===0||f.status===1?f.status:undefined
  query.value.roleId=typeof f.role==='number'?f.role:undefined
  searchUserId.value=undefined
  searchUserIdText.value=typeof f.id==='string'?f.id:''
  handleSearch()
}
const handleUserChange = (val?: number) => {
  searchUserIdText.value = ''
  query.value.userId = val
  query.value.pageNum = 1
  fetchUsers()
}

const roleFormatter = (row: any) => {
  if (Array.isArray(row.roles)) {
    // 兼容 roles 为对象数组
    if (row.roles.length > 0 && typeof row.roles[0] === 'object') {
      return row.roles.map((r: any) => r.roleName).join(', ')
    }
    // 兼容 roles 为字符串数组
    return row.roles.join(', ')
  }
  return ''
}

let listRequest=0
const fetchUsers = async () => {
  const request=++listRequest
  loading.value = true
  try {
    const res = await pageUsers(query.value)
    if(request!==listRequest)return
    if (res.code === 0 && res.data) {
      users.value = res.data.list
      total.value = res.data.total
    } else {
      ElMessage.error(res.msg || '获取用户列表失败')
    }
  } catch (e) {
    if(request===listRequest) ElMessage.error('获取用户列表失败')
  } finally {
    if(request===listRequest) loading.value = false
  }
}

const fetchUserStats = async () => {
  try {
    const res = await getUserStats()
    if (res.code === 0 && res.data) {
      userStats.value = res.data
    }
  } catch {}
}

const fetchRoles = async () => {
  try {
    const res = await getRoleList()
    if (res.code === 0 && res.data) {
      roleOptions.value = res.data
    }
  } catch {}
}

const handleSearch = () => {
  const userIdText = searchUserIdText.value.trim()
  if (userIdText && (!/^\d+$/.test(userIdText) || !Number.isSafeInteger(Number(userIdText)) || Number(userIdText) <= 0)) {
    ElMessage.warning('请输入有效的正整数用户 ID')
    return
  }
  query.value.userId = userIdText ? Number(userIdText) : searchUserId.value
  query.value.pageNum = 1
  fetchUsers()
}

const handleReset = async () => {
  searchUserId.value = undefined
  searchUserIdText.value = ''
  query.value = { pageNum: 1, pageSize: query.value.pageSize, userId: undefined, username: undefined, roleId: undefined, email: undefined }
  if (route.query.overview === '1') await router.replace({ path: route.path, query: {} })
  else fetchUsers()
}

const handlePageChange = (page: number) => {
  query.value.pageNum = page
  fetchUsers()
}

const handleSizeChange = (size: number) => {
  prefs.size = size
  query.value.pageSize = size
  query.value.pageNum = 1
  fetchUsers()
}

const handleSortChange = (payload: { column: any; prop: string; order: 'ascending' | 'descending' | null }) => {
  const { prop, order } = payload || ({} as any)
  if (!order || !prop) {
    query.value.orderBy = undefined
  } else {
    const dir = order === 'ascending' ? 'asc' : 'desc'
    const column = ({ createdAt: 'created_at', lastLoginTime: 'last_login_time' } as Record<string, string>)[prop] || prop
    query.value.orderBy = `${column} ${dir}`
  }
  query.value.pageNum = 1
  fetchUsers()
}

const handleAdd = () => {
  isEdit.value = false
  currentUser.value = {}
  rolesInput.value = []
  password.value = ''
  dialogVisible.value = true
}

const normalizeStatus = (value: unknown): number | undefined => {
  if (value === 'ENABLED' || value === 1 || value === true) return 1
  if (value === 'DISABLED' || value === 0 || value === false) return 0
  return undefined
}

const handleEdit = (row: UserInfo) => {
  isEdit.value = true
  currentUser.value = { ...row, status: normalizeStatus(row.status), aiGenerationEnabled: row.aiGenerationEnabled !== false }
  if (Array.isArray(row.roles)) {
    // 统一将角色映射为 roleCode 字符串数组
    rolesInput.value = (row.roles as RoleInfo[]).map((r: RoleInfo) => r.roleCode)
  } else {
    rolesInput.value = []
  }
  dialogVisible.value = true
}

const handleSave = async () => {
  const username = currentUser.value.username?.trim()
  const nickname = currentUser.value.nickname?.trim()
  const email = currentUser.value.email?.trim().toLowerCase()
  const passwordValue = password.value.trim()

  if (!username || !email) {
    ElMessage.error('用户名和邮箱不能为空')
    return
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    ElMessage.error('邮箱格式不正确')
    return
  }
  if (!isEdit.value && !passwordValue) {
    ElMessage.error('新增用户时密码不能为空')
    return
  }
  if (!isEdit.value && (passwordValue.length < 6 || passwordValue.length > 20)) {
    ElMessage.error('密码长度必须在6-20个字符之间')
    return
  }

  let res
  if (isEdit.value && currentUser.value.id) {
    // 使用强制的 UserUpdateDTO 类型
    const rawStatus = (currentUser.value as any).status
    let mappedStatus: number | undefined
    if (rawStatus === 'ENABLED' || rawStatus === 1 || rawStatus === true) {
      mappedStatus = 1
    } else if (rawStatus === 'DISABLED' || rawStatus === 0 || rawStatus === false) {
      mappedStatus = 0
    } else {
      mappedStatus = undefined
    }

    const updatePayload: UserUpdateDTO = {
      aiGenerationEnabled: currentUser.value.aiGenerationEnabled,
      username,
      nickname: nickname || undefined,
      avatar: currentUser.value.avatar || undefined,
      status: mappedStatus,
      roles: rolesInput.value
    }
    res = await updateUser(currentUser.value.id, updatePayload)
  } else {
    const createPayload: AdminEmailAccountCreateDTO = {
      username,
      nickname: nickname || undefined,
      email,
      password: passwordValue,
      roles: rolesInput.value
    }
    res = await registerEmailAccount(createPayload)
  }

  if (res.code === 0) {
    ElMessage.success(isEdit.value ? '编辑成功' : '注册成功')
    dialogVisible.value = false
    fetchUsers()
    fetchUserStats()
  } else {
    ElMessage.error(res.msg || (isEdit.value ? '编辑失败' : '新增失败'))
  }
}

watch(() => route.query, () => {
  searchUserId.value = undefined
  searchUserIdText.value = ''
  query.value = { pageNum: 1, pageSize: query.value.pageSize, orderBy: 'id desc', ...parseOverviewFilters(route.query) }
  fetchUsers()
})
onMounted(() => {
  fetchUsers()
  fetchUserStats()
  fetchRoles()
})
</script>

<style scoped>
.login-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.ai-setting-hint { color: #909399; font-size: 12px; margin: 8px 0 0; }
.overview-filter { margin-bottom: 16px; }
.user-management-page {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.page-header h2 {
  margin: 0;
  color: #333;
  font-size: 18px;
  font-weight: 600;
}

.el-table {
  flex: 1;
  margin-bottom: 24px;
}

.stats-panel {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.stat-item {
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;
}

.stat-label {
  color: #606266;
  font-size: 13px;
  margin-bottom: 8px;
}

.stat-value {
  color: #1f2937;
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
}

.el-dialog {
  .el-dialog__body {
    max-height: 60vh;
    overflow-y: auto;
  }
}

.filters {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}
</style>
