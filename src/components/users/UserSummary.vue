<template>
  <RecordSummary
    :title="user.nickname || user.username || '用户'"
    :identity="String(user.id)"
    :image="user.avatar"
    :metrics="{
      购买应用: user.purchasedAppCount,
      累计激活: user.activationCount,
      会员: user.premium?.active ? 'Premium' : '普通',
    }"
  >
    <template #actions>
      <router-link
        target="_blank"
        rel="noopener"
        :to="{ path: '/marketing/user-profiles', query: { userId: user.id } }"
        >用户画像 ↗</router-link
      >
      <template v-if="user.email">
        <router-link target="_blank" rel="noopener" :to="{ path: '/orders/history', query: { email: user.email } }"
          >邮箱订单 ↗</router-link
        >
        <router-link
          target="_blank"
          rel="noopener"
          :to="{ path: '/dashboard/activations/user', query: { email: user.email } }"
          >邮箱激活记录 ↗</router-link
        >
      </template>
      <router-link target="_blank" rel="noopener" :to="{ path: '/ops/points-ledger', query: { userId: user.id } }"
        >收支流水 ↗</router-link
      >
    </template>
    <el-descriptions :column="1" border>
      <el-descriptions-item label="用户名">{{ user.username }}</el-descriptions-item>
      <el-descriptions-item label="邮箱"
        >{{ user.email || '—' }}
        {{ user.emailVerified == null ? '' : user.emailVerified ? '已验证' : '未验证' }}</el-descriptions-item
      >
      <el-descriptions-item label="账号状态">{{
        String(user.isDeleted) === '1'
          ? '已删除'
          : user.status === 1
            ? '正常'
            : user.status === 0
              ? '已禁用'
              : '未知'
      }}</el-descriptions-item>
      <el-descriptions-item label="角色">{{ roles || '—' }}</el-descriptions-item>
      <el-descriptions-item label="注册来源">{{ source || '未知' }} · {{ method || '未知' }}</el-descriptions-item>
      <el-descriptions-item label="注册时间">{{
        formatUserManagementTime(user.createdAt, 'beijing')
      }}</el-descriptions-item>
      <el-descriptions-item label="最后登录"><UserLoginTime :value="user.lastLoginTime" /></el-descriptions-item>
      <el-descriptions-item label="应用登录记录">{{
        [user.iosAppLoggedIn && 'iOS', user.androidAppLoggedIn && 'Android'].filter(Boolean).join('、') || '—'
      }}</el-descriptions-item>
      <el-descriptions-item v-if="user.premium?.active" label="会员期限">{{
        user.premium.lifetime ? '终身' : formatUserManagementTime(user.premium.expiresAt)
      }}</el-descriptions-item>
    </el-descriptions>
  </RecordSummary>
</template>
<script setup lang="ts">
import RecordSummary from '@/components/common/RecordSummary.vue'
import UserLoginTime from './UserLoginTime.vue'
import { formatUserManagementTime } from '@/utils/userManagementTime'
import type { UserInfo } from '@/types/user'
defineProps<{ user: UserInfo; roles: string; source?: string; method?: string }>()
</script>
