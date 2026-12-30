import axios from 'axios'
import { expireSession, outdated } from '@/config/axios'
import { useUserStore } from '@/store/user'

export interface Asset { id: string; filename: string; sha256: string; bytes: number; url: string; mimeType: string }
export interface CMS {
  status: 'draft' | 'published'; accessPolicy: 'free' | 'pro'; rightsConfirmed: boolean
  reviewRequired?: boolean; verifiedContentSHA256?: string; deviceVerified: boolean; verificationNotes: string; verifiedPackageSHA256?: string
  imageAssetID?: string; packageAssetID?: string; previewAssetID?: string
}
export interface Design {
  id: string; name: string; subtitle: string; kind: string; symbol: string; story?: string
  imageResource?: string; imageURL?: string; timeColor?: string; cms: CMS
  template?: { baseFace: string; color: string; style: string; slots: { position: string; component: string }[]; setup: string[] }
  package?: { faceID: string; [key: string]: unknown }
  [key: string]: unknown
}
export interface Series {
  id: string; name: string; subtitle: string; story: string; symbol: string; accent: string
  coverDesignID?: string; designs: Design[]; [key: string]: unknown
}
export interface Draft { revision: number; series: Series[] }
export interface Publication { version: number; publishedAt: string; note: string }
export const emptyCMS = (): CMS => ({ status: 'draft', accessPolicy: 'free', rightsConfirmed: true, deviceVerified: false, verificationNotes: '' })
const defaultService = import.meta.env.DEV ? 'http://localhost:8088' : 'https://api.wristo.io'
export const iwatchBaseURL = (import.meta.env.VITE_WRISTO_API_BASE_URL || defaultService).replace(/\/$/, '').replace(/\/api$/, '')
// A phone scanning a QR code cannot resolve the Dashboard's relative API proxy.
export function reviewLink(token: string) {
  const service = /^https?:\/\//i.test(iwatchBaseURL) ? iwatchBaseURL : defaultService
  return `${service}/iwatch/review#token=${encodeURIComponent(token)}`
}

const client = axios.create({ baseURL: iwatchBaseURL, timeout: 120000 })
client.interceptors.request.use(config => {
  const token = useUserStore().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
client.interceptors.response.use(
  response => {
    if (outdated(response.config)) throw new axios.CanceledError('Session changed')
    if ([401, 3012].includes(response.data?.code)) expireSession()
    return response
  },
  error => {
    if (error.response?.status === 401 && !outdated(error.config)) expireSession()
    return Promise.reject(error)
  }
)
async function data<T>(operation: Promise<{ data: { code: number; data: T; message?: string; msg?: string } }>): Promise<T> {
  try {
    const { data: result } = await operation
    if (result.code !== 0) throw new Error(result.message || result.msg || '请求失败')
    return result.data
  } catch (error) {
    if (axios.isAxiosError(error)) throw new Error(error.response?.data?.message || error.response?.data?.msg || error.message)
    throw error
  }
}
const root = '/api/admin/iwatch/v1'
export const getDraft = () => data<Draft>(client.get(root + '/draft'))
export const saveDraft = (draft: Draft) => data<Draft>(client.put(root + '/draft', draft))
const assetLinks = new Map<string, string>()
let assetLinkToken = ''
function ensureLinkSession() {
  const token = useUserStore().token || ''
  if (assetLinkToken !== token) { assetLinks.clear(); assetLinkToken = token }
  return token
}
export const listAssets = async () => {
  const token = ensureLinkSession()
  const assets = await data<Asset[]>(client.get(root + '/assets'))
  if (token === ensureLinkSession()) for (const asset of assets) assetLinks.set(asset.id, asset.url)
  return assets
}
export const listPublications = () => data<Publication[]>(client.get(root + '/publications'))
export const publishDraft = (revision: number, note: string) => data<Publication>(client.post(root + '/publish', { revision, note }))
export const restorePublication = (version: number) => data<Publication>(client.post(`${root}/publications/${version}/restore`))
export const uploadAsset = async (file: File) => {
  const token = ensureLinkSession()
  const form = new FormData(); form.append('file', file); if (file.type.startsWith('image/')) form.append('standardImage', 'true')
  const asset = await data<Asset>(client.post(root + '/assets', form))
  if (token === ensureLinkSession()) assetLinks.set(asset.id, asset.url)
  return asset
}

// Use list-provided URLs directly. Never attach the Dashboard bearer to CDN/S3 requests.
async function assetBlob(id: string, signal?: AbortSignal, thumbnail = false): Promise<Blob> {
  const token = ensureLinkSession()
  let url = assetLinks.get(id)
  if (thumbnail || !url || !url.startsWith('https://')) {
    const response = await client.get(`${root}/assets/${encodeURIComponent(id)}${thumbnail ? '/thumbnail' : ''}`, { responseType: 'blob', signal })
    return response.data
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (response.ok) return response.blob()
    if (attempt || ![401, 403].includes(response.status)) throw new Error('资源加载失败')
    const link = await data<{ url: string }>(client.get(`${root}/assets/${encodeURIComponent(id)}/link`, { signal }))
    if (token !== ensureLinkSession()) throw new Error('登录状态已变更')
    if (!link.url.startsWith('https://')) throw new Error('无效资源地址')
    url = link.url; assetLinks.set(id, url)
  }
  throw new Error('资源加载失败')
}
export const getAssetPreview = (id: string, signal?: AbortSignal): Promise<Blob> => assetBlob(id, signal)

export interface CheckIssue { seriesID: string; designID: string; name: string; message: string }
export const checkDraft = (draft: Draft) => data<CheckIssue[]>(client.post(root + '/preflight', draft))

// Session-only bounded thumbnail cache; never persist private images or credentials.
const thumbnails = new Map<string, Blob>()
const pendingThumbnails = new Map<string, Promise<Blob>>()
let thumbnailToken = '', thumbnailBytes = 0
export async function getAssetThumbnail(id: string): Promise<Blob> {
  const token = useUserStore().token || ''
  if (thumbnailToken !== token) {
    thumbnails.clear(); pendingThumbnails.clear(); thumbnailBytes = 0; thumbnailToken = token
  }
  const cached = thumbnails.get(id)
  if (cached) { thumbnails.delete(id); thumbnails.set(id, cached); return cached }
  const pending = pendingThumbnails.get(id)
  if (pending) return pending
  const request = assetBlob(id, undefined, true).then(blob => {
    if (thumbnailToken === token && blob.size <= 16 * 1024 * 1024) {
      while (thumbnails.size && thumbnailBytes + blob.size > 16 * 1024 * 1024) {
        const key = thumbnails.keys().next().value!
        thumbnailBytes -= thumbnails.get(key)!.size; thumbnails.delete(key)
      }
      thumbnails.set(id, blob); thumbnailBytes += blob.size
    }
    return blob
  }).finally(() => { if (pendingThumbnails.get(id) === request) pendingThumbnails.delete(id) })
  pendingThumbnails.set(id, request)
  return request
}

export interface ReviewTicket { id: string; token: string; contentSHA256: string; revision: number; expiresAt: string }
export interface ReviewTask extends Omit<ReviewTicket, 'token'> {
  reviewerId: number
  active: boolean
  reports: { id: string; reviewerId: number; hasScreenshot: boolean; device: string; watchOS: string; outcome: string; notes: string; submittedAt: string }[]
}
export const reviewHistory = (designID: string) => data<ReviewTask[]>(client.get(root + '/reviews', { params: { designID } }))
export const reviewQrLink = (token: string) => `wristo-review://open#token=${encodeURIComponent(token)}`
export const createSharedReview = (revision: number, designID: string) =>
  data<ReviewTicket>(client.post(root + '/reviews', { revision, designID, shared: true }))
export const createReview = (revision: number, designID: string, reviewerId: number) => data<ReviewTicket>(client.post(root + '/reviews', { revision, designID, reviewerId }))
export const revokeReview = (id: string) => data<boolean>(client.post(`${root}/reviews/${id}/revoke`))
export const approveReview = (id: string, revision: number, notes: string, rightsConfirmed = false) =>
  data<Draft>(client.post(`${root}/reviews/${id}/approve`, { revision, notes, rightsConfirmed }))

export interface BatchReviewResult extends Draft { approvedDesignIDs: string[]; failed: { designID: string; name: string; message: string }[] }
export const approveReviews = (revision: number, designIDs: string[], notes: string, skipFailures = false) => data<BatchReviewResult>(client.post(`${root}/reviews/batch-approve`, { revision, designIDs, notes, skipFailures }))

export interface WatchfaceDependency { position: string; name: string; bundleID: string; itemID: string; system: boolean }
export interface WatchfaceInspection { baseFace: string; color: string; previewBase64: string; dependencies: WatchfaceDependency[] }
export const inspectWatchface = (file: File) => {
  const form = new FormData(); form.append('file', file)
  return data<WatchfaceInspection>(client.post(root + '/watchface/inspect', form))
}

export interface AppleWatchOverview {
  publishedVersion: number
  published: number
  pending: number
  series: number
  assets: number
  iapEnabled: boolean
  environment: string
  activeChains: number
  recent: { filename: string; event: string; time: string }[]
}
export const getAppleWatchOverview = () => data<AppleWatchOverview>(client.get('/api/admin/apple-watch/overview'))

export interface WatchProductRow {
  id: string
  name: string
  seriesId: string
  seriesName: string
  policy: string
  verified: boolean
  source: 'studio' | 'catalog'
  version: number | null
}
export const getWatchProducts = (name: string, page: number) =>
  data<WatchProductRow[]>(client.get('/api/admin/apple-watch/products', { params: { name, page } }))

export interface WatchSubmission {
  coverUrl?: string
  id: string
  userId: number
  name: string
  version: number
  displayName: string
  submittedAt: string
}
export const pendingSubmissions = () => data<WatchSubmission[]>(client.get(root + '/submissions'))
export const rejectSubmission = (id: string, reason: string) =>
  data<boolean>(client.post(root + '/submissions/' + encodeURIComponent(id) + '/reject', { reason }))
export const selectSubmission = (id: string, revision: number, seriesId: string) =>
  data<{ productId: string }>(client.post(root + '/submissions/' + encodeURIComponent(id) + '/select', { revision, seriesId }))

export async function reviewScreenshot(id: string) {
  const response = await client.get<Blob>(root + '/reports/' + encodeURIComponent(id) + '/screenshot', { responseType: 'blob' })
  if (!response.data.type.startsWith('image/jpeg')) throw new Error('无法读取截图')
  return response.data
}
