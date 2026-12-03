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
  SUCCESS: '发送成功',
  FAILED: '发送失败',
  REJECTED: '已拒绝',
  SKIPPED_DAILY_LIMIT: '已达每日上限',
}
export const displayDate = (value?: string | number | null) =>
  value ? new Date(value).toLocaleString('zh-CN') : '—'
