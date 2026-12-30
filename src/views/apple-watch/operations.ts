import { categories, languages } from '../../types/appleWatch'
import type { Action, Draft, Edition, Layout } from '../../types/appleWatch'

export function percent(count: number, total: number) {
  if (!Number.isSafeInteger(count) || !Number.isSafeInteger(total) || total <= 0 || count < 0 || count > total) return '—'
  return (count * 100 / total).toLocaleString('zh-CN', { maximumFractionDigits: 1 }) + '%'
}

export function draftOf(row?: Edition): Draft {
  const translations = Object.fromEntries(Object.keys(languages).map(code => {
    const copy = row?.offer.translations[code]
    return [code, { name: copy?.name || '', description: copy?.description || '' }]
  }))
  return {
    offerId: row?.offer.id, sourceRef: row?.sourceRef || null, revision: row?.revision ?? 0,
    category: row?.offer.category || 'ESSENTIALS', accessType: row?.offer.accessType || 'FREE',
    minimumWatchOS: row?.offer.minimumWatchOS || '10.0', models: [...row?.offer.models || []], translations,
  }
}

export function validateGallery(files: File[]) {
  if (files.length > 6) throw new Error('最多上传 6 张商品图')
  if (files.some(file => !['image/png','image/jpeg'].includes(file.type) || !file.size || file.size > 8 * 1024 ** 2))
    throw new Error('每张商品图须为 8 MiB 以内的 PNG 或 JPEG')
}

export function validateDraft(doc: Draft, file?: File): Draft {
  if ((!doc.offerId && !file) || file && (!/\.watchface$/i.test(file.name) || !file.size || file.size > 50 * 1024 * 1024))
    throw new Error('请上传 50 MB 以内的 .watchface 原包')
  if (!['FREE','PREMIUM'].includes(doc.accessType) || !Object.prototype.hasOwnProperty.call(categories, doc.category))
    throw new Error('请选择商品权益和分类')
  if (!/^[1-9]\d?\.\d{1,2}$/.test(doc.minimumWatchOS)) throw new Error('请填写最低 watchOS 版本，例如 10.0')
  const sourceRef = doc.sourceRef?.trim() || null
  if (sourceRef && !/^[\w.:-]{1,100}$/.test(sourceRef)) throw new Error('素材编号只支持字母、数字和 _ . : -')
  const translations: Draft['translations'] = {}
  for (const [code, label] of Object.entries(languages)) {
    const name = doc.translations[code]?.name?.trim()
    const description = doc.translations[code]?.description?.trim()
    if (!name && !description && !['zh-Hans', 'en'].includes(code)) continue
    if (!name || !description || name.length > 100 || description.length > 2000)
      throw new Error('请完整填写' + label + '名称和介绍')
    translations[code] = { name, description }
  }
  return { ...doc, sourceRef, translations }
}

export function available(row: Edition): Action[] {
  const current = row.publishedVersion === row.offer.version
  if (row.state === 'RELEASED') return [current ? 'UNLIST' : 'RESTORE']
  if (row.offer.version !== row.latestVersion) return []
  if (row.state === 'DRAFT') return ['SUBMIT']
  if (row.state === 'APPROVED') return ['PUBLISH']
  if (row.state === 'REVIEWING') return ['APPROVE', 'REJECT']
  return []
}

export function layoutOf(current?: Layout): Layout {
  return { revision: current?.revision ?? 0, banners: [...current?.banners || []],
    recommendations: [...current?.recommendations || []] }
}

export function validLayout(layout: Layout, published: number[]) {
  return [layout.banners, layout.recommendations].every((ids, i) =>
    ids.length <= [12, 100][i] && new Set(ids).size === ids.length && ids.every(id => published.includes(id)))
}

export function move(ids: number[], index: number, step: number) {
  const target = index + step
  if (index < 0 || index >= ids.length || target < 0 || target >= ids.length) return
  ids.splice(target, 0, ...ids.splice(index, 1))
}

export function nameOf(row: Edition) {
  return row.offer.translations['zh-Hans']?.name || row.offer.translations.en.name
}

export function message(error: unknown) {
  if (error && typeof error === 'object' && 'msg' in error && typeof error.msg === 'string') return error.msg
  return error instanceof Error ? error.message : '操作失败，请刷新后重试'
}
