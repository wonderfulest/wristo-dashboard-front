import type { Draft, Edition } from '../../types/appleWatch'
import { validateDraft } from './operations'

interface Item {
  sha256: string
  bytes: number
  file: string
  metadata: Draft
}
export interface Job {
  doc: Draft
  file: File
  digest: string
  state: 'ready' | 'exists' | 'saved'
}

// Only use file handles explicitly selected by the operator. The manifest
// cannot set IDs, request a publication or point to a remote file.
export async function prepareBatch(raw: string, files: File[], existing: Edition[]): Promise<Job[]> {
  const input = JSON.parse(raw)
  if (input?.schema !== 'wristo.apple.drafts.v1' || input.mode !== 'DRAFT' ||
      !Array.isArray(input.items) || !input.items.length || input.items.length > 100)
    throw new Error('请选择 1 至 100 款 Apple Watch 商品的草稿清单')
  const names = new Map(files.filter(f => /\.watchface$/i.test(f.name)).map(f => [f.name, f]))
  const seen = new Set<string>()
  const jobs: Job[] = []
  for (const item of input.items as Item[]) {
    const m = item?.metadata
    const ref = m?.sourceRef?.trim()
    if (!ref || m.offerId != null || m.revision !== 0 || !Array.isArray(m.models) ||
        !/^[a-f0-9]{64}$/.test(item.sha256) || typeof item.file !== 'string' ||
        seen.has(ref) || seen.has(item.sha256)) throw new Error('素材编号、版本或文件摘要无效或重复')
    seen.add(ref)
    seen.add(item.sha256)
    const file = names.get(item.file.split('/').pop() || '')
    if (!file || file.size !== item.bytes) throw new Error(ref + ' 缺少匹配的原包或大小不符')
    const doc = validateDraft({revision: 0, sourceRef: ref, accessType: m.accessType, category: m.category,
      minimumWatchOS: m.minimumWatchOS, models: m.models, translations: m.translations}, file)
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())),
      v => v.toString(16).padStart(2, '0')).join('')
    if (digest !== item.sha256) throw new Error(ref + ' 的原包摘要与清单不符')
    const old = existing.find(row => row.sourceRef === ref)
    if (old && old.sha256 !== digest) throw new Error(ref + ' 已有其他原包，请在原商品上新建版本')
    jobs.push({ doc, file, digest, state: old ? 'exists' : 'ready' })
  }
  return jobs
}
