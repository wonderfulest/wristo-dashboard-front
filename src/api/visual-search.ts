import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export type VisualFilter = Partial<Record<'display' | 'style' | 'color' | 'density' | 'layout' | 'scene' | 'readability', string>>
export type VisualProfile = {
  display: string
  style: string
  density: string
  layout: string
  color: string
  region: string
  readability: number
  basis: string
  scenes: string[]
  palette: string[]
  tags: string[]
  review: string[]
  reviewNote?: string
}
export type VisualCard = {
  appId: number
  name: string
  image?: string
  source?: 'raw' | 'hero'
  profile?: VisualProfile
  similarity?: number
  ambientMatch?: boolean
  peer?: { appId: number; name: string; image: string; exact: boolean; similarity: number }
  existing: string[]
}
export type VisualPage = {
  enabled: boolean
  upload: boolean
  invalid: boolean
  revision: string
  generated: string
  total: number
  indexed: number
  review: number
  held: number
  identical: number
  near: number
  displays: Record<string, number>
  styles: Record<string, number>
  matched: number
  items: VisualCard[]
}
export type VisualQuery = {
  appIds: number[] | null
  page: number
  text: string
  state: string
  similarTo?: number
  filter?: VisualFilter
  probe?: VisualProbe
  untagged?: boolean
}

export type VisualProbe = { appearance: string; layout: string }
export type VisualReference = { probe: VisualProbe; preview: string }
const base = '/admin/home-v2/visual'
export async function encodeVisual(image: Blob, signal: AbortSignal) {
  const response = await instance.post<unknown, ApiResponse<VisualProbe>>(base + '/reference', image,
    { signal, headers: { 'Content-Type': image.type } })
  if (response.code !== 0 || !response.data) throw Error(response.msg || '无法处理图片')
  return response.data
}
export async function inspectVisual(query: VisualQuery, signal: AbortSignal) {
  const response = await instance.post<unknown, ApiResponse<VisualPage>>(base, query, { signal })
  if (response.code !== 0 || !response.data) throw Error(response.msg || '无法读取视觉索引')
  return response.data
}
export async function applyVisualTags(appId: number, revision: string) {
  const response = await instance.post<unknown, ApiResponse<string[]>>(base + '/' + appId + '/tags', { revision })
  if (response.code !== 0 || !response.data) throw Error(response.msg || '未能写入标签')
  return response.data
}
