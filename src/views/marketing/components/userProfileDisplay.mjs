export function loginRecency(value, now = Date.now()) {
  if (!value) return '暂无登录记录'
  const time = new Date(value).getTime()
  if (!Number.isFinite(time) || time > now) return '暂无有效登录时间'
  const days = Math.floor((now - time) / 86400000)
  return days === 0 ? '最近 24 小时内登录' : `${days} 天未登录`
}

export function purchaseAmount(amount, currency) {
  if (amount == null || !Number.isFinite(Number(amount))) return '暂无金额'
  // Purchase amounts follow the existing order list's minor-unit convention.
  return `${currency || '币种未记录'} ${(Number(amount) / 100).toFixed(2)}`
}
