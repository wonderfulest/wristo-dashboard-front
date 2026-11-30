import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export type AiScene = 'TAGS' | 'DESCRIPTION' | 'BANNER' | 'WATCHFACE' | 'WATCHFACE_ADJUST'
export interface AiModel {
  id: string
  provider: 'BAILIAN' | 'OPENAI'
  model: string
  capability: 'TEXT' | 'IMAGE'
  enabled: boolean
}
export interface AiSettings {
  enabled: boolean
  models: AiModel[]
  scenes: Record<AiScene, { enabled: boolean; modelId: string; creditCost: number }>
}
export interface AiAdminView {
  settings: AiSettings
  credentials: Record<string, boolean>
  active: boolean
  version: number
}
export const getStudioAi = (): Promise<ApiResponse<AiAdminView>> => instance.get('/admin/studio-ai')
export const saveStudioAi = (settings: AiSettings, version: number): Promise<ApiResponse<AiAdminView>> => instance.put('/admin/studio-ai', settings, { headers: { 'X-Config-Version': version } })

export interface OpenAiKeyItem { id: string; label: string; maskedKey: string; enabled: boolean; key?: string }
export interface OpenAiKeysView {
  managed: boolean; selectedId: string | null; keys: OpenAiKeyItem[]; version: number
  encryptionReady: boolean; environmentConfigured: boolean
}
export const getOpenAiKeys = (): Promise<ApiResponse<OpenAiKeysView>> => instance.get('/admin/studio-ai/keys')
export const saveOpenAiKeys = (data: OpenAiKeysView): Promise<ApiResponse<OpenAiKeysView>> => instance.put('/admin/studio-ai/keys', {
  managed: data.managed, selectedId: data.selectedId, version: data.version,
  keys: data.keys.map(({ id, label, enabled, key }) => ({ id, label, enabled, key }))
})
