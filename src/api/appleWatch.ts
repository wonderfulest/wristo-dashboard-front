import client from '@/config/axios'
import type { ApiResponse } from '@/types/common'
import type { Action, Draft, Edition, History, Insights, Layout, Overview, Picture, Work } from '@/types/appleWatch'

const root = '/admin/v3/apple-watch'

async function result<T>(request: Promise<ApiResponse<T>>) {
  const { data } = await request
  if (data == null) throw new Error('Apple Watch 服务未返回数据')
  return data
}

export const appleWatch = {
  overview: () => result<Overview>(client.get(root)),
  insights: (signal: AbortSignal) => result<Insights>(client.get(root + '/insights', { signal })),
  history: (id: number) => result<History>(client.get(root + '/offers/' + id)),
  work: (id: number) => result<Work>(client.get(root + '/works/' + id)),
  visibility: (revision: number, visible: boolean, note: string) =>
    result<Overview['visibilityHistory'][number]>(client.post(root + '/visibility', { revision, visible, note })),
  save(metadata: Draft, file?: File, workId?: number, pictures?: File[]) {
    const body = new FormData()
    body.set('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json;charset=UTF-8' }), 'metadata.json')
    if (file) body.set('file', file)
    if (workId != null) body.set('workId', String(workId))
    if (pictures) {
      body.set('replaceGallery', 'true')
      for (const picture of pictures) body.append('gallery', picture)
    }
    return result<Edition>(client.post(root + '/offers', body, {
      headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000,
    }))
  },
  action(row: Edition, operation: Action, note: string, systemVerified: boolean) {
    return result<Edition>(client.post(root + '/offers/' + row.offer.id + '/actions', {
      revision: row.revision, version: row.offer.version, operation, note, systemVerified,
    }))
  },
  home({revision, banners, recommendations}: Layout, restoreFrom?: number) {
    return result<Layout>(client.post(root + '/home', {revision, banners, recommendations, restoreFrom}))
  },
  async asset({id, version}: Edition['offer'], kind: 'preview' | 'package' | Picture, signal?: AbortSignal) {
    const key = typeof kind === 'string' ? kind : 'gallery/' + kind.slot
    const path = root + '/offers/' + id + '/versions/' + version + '/' + key
    const blob = await client.get<Blob, Blob>(path, { responseType: 'blob', timeout: 120000, signal })
    const mime = typeof kind === 'object' ? kind.mime : kind === 'preview' ? 'image/png' : 'application/vnd.apple.watchface'
    if (blob.type !== mime)
      throw new Error('文件格式不正确')
    return blob
  },
}
