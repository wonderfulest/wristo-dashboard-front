import type { Opportunity } from '@/types/revenue-insights'

export const count = (n: number) => n.toLocaleString('zh-CN')
export const money = (n: number | null) =>
  n == null ? '—' : (n / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const percent = (n: number | null) => (n == null ? '—' : (n * 100).toFixed(2) + '%')
export const ratio = (n: number, d: number) => (d > 0 ? n / d : null)
export const change = (n: number | null, unit = '%') =>
  n == null ? '—' : (n > 0 ? '+' : '') + (n * 100).toFixed(2) + unit

export function duration(seconds: number | null) {
  if (seconds == null) return '—'
  if (seconds < 60) return Math.round(seconds) + ' 秒'
  if (seconds < 3600) return Math.round(seconds / 60) + ' 分钟'
  if (seconds < 86400) return (seconds / 3600).toFixed(1) + ' 小时'
  return (seconds / 86400).toFixed(1) + ' 天'
}

export function shiftDay(day: string, days: number) {
  const date = new Date(day + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function yesterday(now = Date.now()) {
  return new Date(now - 16 * 3600000).toISOString().slice(0, 10)
}

export function validRange(from: string, to: string, latest: string) {
  const isDate = (day: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && shiftDay(day, 0) === day
  return isDate(from) && isDate(to) && from >= '2000-01-01' && from <= to && to <= latest && shiftDay(to, -179) <= from
}

export const selectionLimit = 200
export const isNew = (item: Opportunity) => !item.inDraft && !item.inRelease
export const poolStatus = (item: Opportunity) =>
  item.inRelease ? (item.inDraft ? '已入池' : '仅已发布') : item.inDraft ? '仅草稿' : '可新增'

export function poolLink(items: Opportunity[], selected: number[]) {
  const allowed = new Set(items.filter(isNew).map((item) => item.appId))
  const ids = [...new Set(selected)].filter((id) => Number.isSafeInteger(id) && id > 0 && allowed.has(id))
  if (!ids.length || ids.length > selectionLimit) return null
  return { path: '/website/home-v2', query: { ids: ids.join(',') } }
}

export interface Cell {
  value: number | string | null
  text: string
  note?: string
  tone?: 'good' | 'warn' | 'neutral'
  meter?: number
}
export interface Row {
  id: string | number
  cells: Cell[]
  flag?: boolean
  recent?: boolean
  selectable?: boolean
}
export interface Sheet {
  title: string
  description: string
  rule: string
  headers: string[]
  rows: Row[]
  filter?: string
  recentFilter?: string
  empty: string
}

export function sortRows(rows: Row[], index: number, ascending: boolean) {
  if (index < 0) return rows
  return [...rows].sort((a, b) => {
    const left = a.cells[index].value
    const right = b.cells[index].value
    if (left == null || right == null) return left == null ? Number(right != null) : -1
    const delta =
      typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right), 'zh-CN', { numeric: true })
    return ascending ? delta : -delta
  })
}

export function csv(headers: string[], rows: Row[]) {
  // Escape formulas in catalog text, including whitespace-prefixed spreadsheet expressions.
  const quote = (text: string, numeric = false) => {
    const safe = !numeric && /^[\s\uFEFF]*[=+@-]/.test(text) ? "'" + text : text
    return '"' + safe.replace(/"/g, '""') + '"'
  }
  return (
    '\uFEFF' +
    [
      headers.map((h) => quote(h)).join(','),
      ...rows.map((row) =>
        row.cells
          .map((cell) => quote(cell.text + (cell.note ? ' · ' + cell.note : ''), typeof cell.value === 'number'))
          .join(','),
      ),
    ].join('\r\n')
  )
}

export function downloadCsv(filename: string, headers: string[], rows: Row[]) {
  const url = URL.createObjectURL(new Blob([csv(headers, rows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
