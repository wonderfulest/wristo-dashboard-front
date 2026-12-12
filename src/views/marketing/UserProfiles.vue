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
        <el-button type="primary" @click="profileDrawer?.openCreate()">新增画像</el-button>
      </div>
    </div>

    <el-alert v-if="refreshMessage" :title="refreshMessage" :type="refreshFailed ? 'warning' : 'success'" :closable="false" show-icon />
    <MarketingContacts ref="contacts" @open-profile="profileDrawer?.openProfileById($event)" />

    <UserProfileDrawer ref="profileDrawer" @changed="contacts?.reload()" />
  </div>
</template>

<script setup lang="ts">
import UserProfileDrawer from './components/UserProfileDrawer.vue'
import MarketingWorkflowNav from './components/MarketingWorkflowNav.vue'
import MarketingContacts from './components/MarketingContacts.vue'
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { refreshAllUserProfiles } from '@/api/user-profile'
import { formatDateTime } from '@/utils/date'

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
    profileDrawer.value?.close()
    await contacts.value?.reload()
  } catch (error) {
    refreshFailed.value = true
    refreshMessage.value = `${error instanceof Error ? error.message : '画像重算请求失败'}。若连接中断，服务端可能仍在处理，请稍后查询确认。`
  } finally { refreshing.value = false }
}
const contacts = ref<InstanceType<typeof MarketingContacts>>()
const profileDrawer = ref<InstanceType<typeof UserProfileDrawer>>()
const route = useRoute()
watch(() => route.query.userId, value => profileDrawer.value?.openByUserId(value))
onMounted(() => profileDrawer.value?.openByUserId(route.query.userId))
</script>

<style scoped>
.user-profiles-page { display: flex; flex-direction: column; gap: 16px; }
.page-header { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
h2 { margin: 0; font-size: 22px; color: var(--el-text-color-primary); }
.page-header p { color: var(--el-text-color-secondary); font-size: 13px; }
.page-header p { margin: 8px 0 0; }
</style>
