export function taskCount(response: { code: number; data?: unknown }, list: boolean) {
  const data = response.data
  const value = list ? (Array.isArray(data) ? data.length : null) : (data as { total?: number })?.total
  if (response.code !== 0 || typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('无法确认任务数量')
  }
  return value
}

export function mailProgress(data: Record<'total' | 'sent' | 'sending' | 'pending' | 'failed' | 'uncertain', number>) {
  const entries = [
    ['总计', data.total], ['服务已接受', data.sent], ['发送中', data.sending],
    ['待发送', data.pending], ['失败', data.failed], ['待核查', data.uncertain],
  ] as const
  return entries.map(([label, count]) => label + ' ' + (Number.isSafeInteger(count) && count >= 0 ? count : '—')).join(' · ')
}
