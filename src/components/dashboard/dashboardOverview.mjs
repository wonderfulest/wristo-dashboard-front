const pad = (value) => String(value).padStart(2, '0')

const formatDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const buildDashboardRange = (rangeType = '7d', now = new Date()) => {
  const end = new Date(now)
  end.setHours(0, 0, 0, 0)
  const dayOffsets = { today: 0, yesterday: 1, dayBeforeYesterday: 2 }
  const dayOffset = dayOffsets[rangeType]
  if (dayOffset !== undefined) {
    end.setDate(end.getDate() - dayOffset)
  }
  const days = dayOffset !== undefined ? 1 : Number.parseInt(rangeType, 10) || 7
  const start = new Date(end)
  start.setDate(end.getDate() - days + 1)
  const startDate = formatDate(start)
  const endDate = formatDate(end)
  return { startDate, endDate, displayPeriod: `${startDate} 至 ${endDate}` }
}

export const buildDesignOutputFilter = (now = new Date()) => {
  const range = buildDashboardRange('today', now)
  return { rangeType: 'today', startDate: range.startDate, endDate: range.endDate, appId: null }
}

export const calculateBusinessMetrics = (sales = [], funnel = null) => {
  const totals = sales.reduce((result, item) => ({
    revenue: result.revenue + (Number(item?.earnings) || 0) / 100,
    orders: result.orders + (Number(item?.orderCount) || 0),
    downloads: result.downloads + (Number(item?.downloads) || 0),
  }), { revenue: 0, orders: 0, downloads: 0 })
  const downloads = Number(funnel?.firstDownloads) || 0
  return {
    ...totals,
    downloads,
    repeatDownloads: Number(funnel?.repeatDownloads) || 0,
    purchaseRate: downloads > 0 ? totals.orders * 100 / downloads : null,
  }
}

export const formatDashboardMetric = (key, value) => {
  if (value === null || value === undefined) return '-'
  if (key === 'revenue') return `$${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  if (key === 'purchaseRate') return `${Number(value).toFixed(1)}%`
  return Number(value).toLocaleString('en-US')
}

const beijingTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

export function formatOverviewUpdate(value) {
  const date = new Date(value || NaN)
  return Number.isNaN(date.getTime()) ? '暂无更新时间' : `更新于 ${beijingTime.format(date)}（北京时间）`
}
