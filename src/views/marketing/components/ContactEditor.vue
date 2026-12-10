<template>
  <el-dialog v-model="visible" :title="form.id ? '编辑联系人' : '新增联系人'" width="min(800px, 95vw)" :close-on-click-modal="false">
    <el-form :model="form" label-position="top" class="contact-form">
      <el-form-item label="联系邮箱（必填）" required><el-input v-model="form.email" type="email" maxlength="254" /></el-form-item>
      <el-form-item label="显示名"><el-input v-model="form.displayName" maxlength="200" /></el-form-item>
      <el-form-item label="性别"><el-select v-model="form.gender"><el-option v-for="(label, value) in genders" :key="value" :label="label" :value="value" /></el-select></el-form-item>
      <el-form-item label="联系邮箱核验状态"><el-select v-model="form.emailStatus"><el-option label="待核验" value="pending" /><el-option label="已人工核验" value="verified" /><el-option label="无效" value="invalid" /></el-select></el-form-item>
      <el-form-item label="Instagram 用户名 / 主页链接"><el-input v-model="form.instagram" placeholder="例如 swimbikerunlaura" maxlength="200" /></el-form-item>
      <el-form-item label="职业"><el-input v-model="form.profession" maxlength="200" /></el-form-item>
      <el-form-item label="粉丝数"><el-input-number v-model="form.followerCount" :min="0" :precision="0" controls-position="right" /><el-checkbox v-model="form.followersApproximate">近似数量</el-checkbox></el-form-item>
      <el-form-item label="粉丝区间（填写数量后自动计算）"><el-select v-model="form.followerRange" :disabled="form.followerCount != null"><el-option v-for="(label, value) in followerRanges" :key="value" :label="label" :value="value" /></el-select></el-form-item>
      <el-form-item label="数据采集时间"><el-date-picker v-model="form.observedAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" /></el-form-item>
      <el-form-item label="负责人"><el-input v-model="form.owner" maxlength="100" /></el-form-item>
      <el-form-item label="帖子数"><el-input-number v-model="form.postCount" :min="0" :precision="0" /></el-form-item>
      <el-form-item label="关注数"><el-input-number v-model="form.followingCount" :min="0" :precision="0" /></el-form-item>
      <el-form-item label="获取来源"><el-input v-model="form.source" maxlength="100" placeholder="Instagram" /></el-form-item>
      <el-form-item label="获取方式"><el-input v-model="form.sourceMethod" maxlength="100" placeholder="人工搜索" /></el-form-item>
      <el-form-item label="搜索关键词"><el-input v-model="form.sourceKeyword" maxlength="200" placeholder="Garmin / 佳明" /></el-form-item>
      <el-form-item label="来源链接"><el-input v-model="form.sourceUrl" maxlength="1000" /></el-form-item>
      <el-form-item label="Garmin 使用状态"><el-select v-model="form.garminStatus"><el-option label="待确认" value="pending" /><el-option label="已确认使用" value="confirmed" /></el-select></el-form-item>
      <el-form-item label="设备型号"><el-input v-model="form.watchModel" maxlength="100" /></el-form-item>
      <el-form-item label="下次跟进时间"><el-date-picker v-model="form.nextFollowUpAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" /></el-form-item>
      <el-form-item class="full" label="备注 / 资料证据"><el-input v-model="form.notes" type="textarea" :rows="3" maxlength="5000" show-word-limit /></el-form-item>
      <el-form-item class="full"><el-checkbox v-model="form.allowSharedEmail">确认该邮箱可由不同联系人共用（例如经纪人邮箱；保存时重新确认）</el-checkbox></el-form-item>
    </el-form>
    <template #footer><el-button :disabled="saving" @click="visible = false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存联系人</el-button></template>
  </el-dialog>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { contactApi, contactError, localDateInput, genders, followerRanges, newContact, type ContactInput } from '@/api/marketing-contact'
const emit = defineEmits<{ saved: [id: string] }>()
const visible = ref(false)
const saving = ref(false)
const form = ref<ContactInput>(newContact())
const open = (value?: ContactInput) => { form.value = value ? { ...value, observedAt: localDateInput(value.observedAt), nextFollowUpAt: localDateInput(value.nextFollowUpAt), allowSharedEmail: false } : newContact(); visible.value = true }
async function save() {
  if (!form.value.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.email.trim())) return ElMessage.warning('请输入格式正确的联系邮箱')
  saving.value = true
  try {
    const result = await contactApi.save({ ...form.value, email: form.value.email.trim() })
    visible.value = false; ElMessage.success('联系人已保存'); emit('saved', result.id)
  } catch (error) { ElMessage.error(contactError(error)) } finally { saving.value = false }
}
defineExpose({ open })
</script>
<style scoped>
.contact-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 20px; }
.contact-form .full { grid-column: 1 / -1; }
.contact-form :deep(.el-select), .contact-form :deep(.el-date-editor), .contact-form :deep(.el-input-number) { width: 100%; }
@media (max-width: 600px) { .contact-form { grid-template-columns: 1fr; } }
</style>
