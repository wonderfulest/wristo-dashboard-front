import axios from 'axios'
import { useUserStore } from '@/store/user'

export interface Asset { id: string; filename: string; sha256: string; bytes: number; url: string; mimeType: string }
export interface CMS {
  status: 'draft' | 'published'; accessPolicy: 'free' | 'pro'; rightsConfirmed: boolean
  deviceVerified: boolean; verificationNotes: string; verifiedPackageSHA256?: string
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
export const emptyCMS = (): CMS => ({ status: 'draft', accessPolicy: 'free', rightsConfirmed: false, deviceVerified: false, verificationNotes: '' })
export const iwatchBaseURL = (import.meta.env.VITE_WRISTO_IWATCH_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8092' : 'https://iwatch-api.wristo.io')).replace(/\/$/, '')
const client = axios.create({ baseURL: iwatchBaseURL, timeout: 120000 })
client.interceptors.request.use(config => {
  const token = useUserStore().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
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
export const listAssets = () => data<Asset[]>(client.get(root + '/assets'))
export const listPublications = () => data<Publication[]>(client.get(root + '/publications'))
export const publishDraft = (revision: number, note: string) => data<Publication>(client.post(root + '/publish', { revision, note }))
export const restorePublication = (version: number) => data<Publication>(client.post(`${root}/publications/${version}/restore`))
export const uploadAsset = (file: File) => {
  const form = new FormData(); form.append('file', file)
  return data<Asset>(client.post(root + '/assets', form))
}

// Fetch private draft images through the authenticated client, never a public URL.
export const getAssetPreview = async (id: string, signal?: AbortSignal): Promise<Blob> => {
  const response = await client.get(`${root}/assets/${encodeURIComponent(id)}`, { responseType: 'blob', signal })
  return response.data
}
