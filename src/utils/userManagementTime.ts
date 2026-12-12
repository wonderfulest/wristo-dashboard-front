// sys_user.created_at uses the database's Beijing CURRENT_TIMESTAMP;
// last_login_time is written by the API in UTC. Keep their source zones explicit.
export function formatUserManagementTime(
  value: string | null | undefined,
  source: 'beijing' | 'utc' = 'utc',
): string {
  const date = parseUserLoginTime(value, source)
  if (!date) return '—'
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const part = (type: string) => parts.find(item => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}:${part('second')}`
}

export function parseUserLoginTime(
  value: string | null | undefined,
  source: 'beijing' | 'utc' = 'utc',
): Date | null {
  if (!value?.trim()) return null
  let input = value.trim().replace(' ', 'T')
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(input)) {
    input += source === 'beijing' ? '+08:00' : 'Z'
  }
  const date = new Date(input)
  return Number.isNaN(date.getTime()) ? null : date
}

export function userLoginRecency(value: string | null | undefined, now = Date.now()) {
  if (!value?.trim()) return { label: '暂无登录记录', tone: 'unknown' }
  const date = parseUserLoginTime(value)
  if (!date || date.getTime() > now) return { label: '暂无有效登录时间', tone: 'unknown' }
  const days = (now - date.getTime()) / 86400000
  if (days <= 1) return { label: '1天内', tone: 'day' }
  if (days <= 3) return { label: '3天内', tone: 'three-days' }
  if (days <= 7) return { label: '7天内', tone: 'week' }
  if (days <= 30) return { label: '一个月内', tone: 'month' }
  if (days <= 90) return { label: '三个月内', tone: 'three-months' }
  return { label: '三个月以上', tone: 'older' }
}
