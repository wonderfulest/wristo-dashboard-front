// sys_user.created_at uses the database's Beijing CURRENT_TIMESTAMP;
// last_login_time is written by the API in UTC. Keep their source zones explicit.
export function formatUserManagementTime(
  value: string | null | undefined,
  source: 'beijing' | 'utc' = 'utc',
): string {
  if (!value?.trim()) return '—'
  let input = value.trim().replace(' ', 'T')
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(input)) {
    input += source === 'beijing' ? '+08:00' : 'Z'
  }
  const date = new Date(input)
  if (Number.isNaN(date.getTime())) return '—'
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const part = (type: string) => parts.find(item => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}:${part('second')}`
}
