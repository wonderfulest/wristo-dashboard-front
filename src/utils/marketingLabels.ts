export const runStatusLabels: Record<string, string> = {
  READY: '等待处理',
  COMPLETED: '处理完成',
  CANCELLED: '已取消',
}
export const campaignStatusLabels: Record<string, string> = {
  DRAFT: '草稿',
  SCHEDULED: '等待排期',
  RUNNING: '处理中',
  COMPLETED: '处理完成',
  CANCELLED: '已取消',
}
export const pushStatusLabels: Record<string, string> = {
  DRAFT: '等待发送',
  SENDING: '发送中',
  SUCCESS: '邮件服务已接受',
  UNCERTAIN: '服务接受状态待核查',
  FAILED: '发送失败',
  REJECTED: '已拒绝',
  SKIPPED_DAILY_LIMIT: '已达每日上限',
}
export const displayDate = (value?: string | number | null) =>
  value ? new Date(value).toLocaleString('zh-CN') : '—'

export const exclusionLabels: Record<string,string> = {prior_campaign:'历史活动已尝试投递',missing_email:'缺少邮箱',invalid_email:'邮箱无效',address_changed:'邮箱或身份已变更',do_not_contact:'拒绝联系',invitation_pending:'待批准本次邀约',no_marketing_permission:'缺少营销许可',complaint:'投诉',hard_bounce:'永久退信',unsubscribed:'已退订或关闭邮件偏好',daily_limit:'今日营销额度已用完',frequency_cap:'达到频控上限',duplicate:'重复邮箱'}
