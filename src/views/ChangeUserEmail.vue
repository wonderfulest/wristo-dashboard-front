<template>
  <div class="page">
    <div class="page-header">
      <el-button @click="goBack">返回</el-button>
    </div>

    <el-card v-loading="userLoading">
      <el-form ref="formRef" :model="form" :rules="rules" :disabled="submitting" label-width="120px" @submit.prevent="handleSubmit">
        <el-form-item label="用户" prop="userId">
          <UserSelect :model-value="form.userId" placeholder="输入用户名或邮箱筛选用户" @change="handleUserChange" />
        </el-form-item>
        <el-form-item label="旧邮箱" prop="oldEmail">
          <el-input v-model="form.oldEmail" placeholder="选择用户后自动带出" disabled />
        </el-form-item>
        <el-form-item label="新邮箱" prop="newEmail">
          <el-input v-model.trim="form.newEmail" placeholder="请输入新邮箱" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="submitting || userLoading" :disabled="userLoading" @click="handleSubmit">提交变更</el-button>
          <el-button :disabled="submitting || userLoading" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { changeUserEmail, getUserDetail, mergeUserEmailEntitlements } from '@/api/user'
import UserSelect from '@/components/users/UserSelect.vue'
import { useUserStore } from '@/store/user'
import type { ChangeUserEmailDTO } from '@/types/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const userLoading = ref(false)

const form = reactive<{ userId?: number; oldEmail: string; newEmail: string }>({
  userId: undefined,
  oldEmail: '',
  newEmail: '',
})

const rules = reactive<FormRules<ChangeUserEmailDTO>>({
  userId: [{ required: true, message: '请选择用户', trigger: 'change' }],
  oldEmail: [
    { required: true, message: '请输入旧邮箱', trigger: 'blur' },
    { type: 'email', message: '旧邮箱格式不正确', trigger: 'blur' },
  ],
  newEmail: [
    { required: true, message: '请输入新邮箱', trigger: 'blur' },
    { type: 'email', message: '新邮箱格式不正确', trigger: 'blur' },
  ],
})

let selection = 0

async function handleUserChange(id?: number) {
  const current = ++selection
  form.userId = id
  form.oldEmail = ''
  form.newEmail = ''
  formRef.value?.clearValidate()
  userLoading.value = !!id
  if (!id) return
  try {
    const { data } = await getUserDetail(id)
    if (selection !== current) return
    if (data?.id !== id || !data.email) {
      ElMessage.error('无法核对原账号和邮箱，请重新选择用户')
      return
    }
    form.oldEmail = data.email
  } catch {
    // The interceptor reports the failure. Never fall back to an address in the URL.
  } finally {
    if (selection === current) userLoading.value = false
  }
}

function goBack() {
  router.back()
}

function handleReset() {
  void handleUserChange()
}

function confirm(message: string, title: string, confirmButtonText: string) {
  return ElMessageBox.confirm(message, title, {
    confirmButtonText,
    cancelButtonText: '取消',
    type: 'warning',
    dangerouslyUseHTMLString: false,
  }).then(() => true, () => false)
}

async function handleSubmit() {
  if (!formRef.value || submitting.value || userLoading.value) return
  const current = selection
  const token = userStore.token
  const active = () => selection === current && token === userStore.token
  submitting.value = true
  try {
    const valid = await formRef.value.validate().catch(() => false)
    if (!active() || !valid || !form.userId || !form.oldEmail) return
    const draft: ChangeUserEmailDTO = {
      userId: form.userId, oldEmail: form.oldEmail, newEmail: form.newEmail.trim(),
    }
    if (draft.oldEmail.toLowerCase() === draft.newEmail.toLowerCase()) {
      ElMessage.warning('新邮箱不能与旧邮箱相同')
      return
    }
    const source = `账号 #${draft.userId}（${draft.oldEmail}）`
    const accepted = await confirm(
      `确认将${source}的邮箱变更为 ${draft.newEmail}？变更后原邮箱将不可用，订单数据会迁移至新邮箱。`,
      '确认变更邮箱', '确认'
    )
    if (!accepted || !active()) return

    try {
      const { data } = await changeUserEmail(draft)
      if (!active()) return
      form.oldEmail = data?.email || draft.newEmail
      ElMessage.success('变更邮箱成功')
    } catch (error) {
      const conflict = error as { code?: number; data?: { id?: number; email?: string } }
      const target = conflict?.data
      if (!active() || conflict?.code !== 409 || !target?.id) return
      if (!Number.isSafeInteger(target.id) || target.id <= 0 || target.id === draft.userId
        || typeof target.email !== 'string' || target.email.toLowerCase() !== draft.newEmail.toLowerCase()) {
        ElMessage.error('无法核对接收账号，请刷新后重试')
        return
      }
      const transfer = { ...draft, targetUserId: target.id, newEmail: target.email }
      const confirmed = await confirm(
        `将${source}的试用、订单和订阅权益转给账号 #${transfer.targetUserId}（${transfer.newEmail}）？两个账号及各自的邮箱均会保留。`,
        '确认合并邮箱权益', '确认合并'
      )
      if (!confirmed || !active()) return
      try {
        await mergeUserEmailEntitlements(transfer)
      } catch {
        // A conflict requires a new confirmation. Never follow a new owner automatically.
        return
      }
      if (!active()) return
      ElMessage.success('邮箱权益合并成功')
    }
    form.newEmail = ''
    formRef.value?.clearValidate()
  } finally {
    submitting.value = false
  }
}

watch(() => route.query.userId, value => {
  const id = typeof value === 'string' ? Number(value) : NaN
  void handleUserChange(Number.isSafeInteger(id) && id > 0 ? id : undefined)
}, { immediate: true })
watch(() => userStore.token, handleReset)
onBeforeUnmount(() => { selection++ })
</script>

<style scoped>
.page {
  padding: 24px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.page-header h2 {
  margin: 0;
  color: #333;
  font-size: 18px;
  font-weight: 600;
}
</style>
