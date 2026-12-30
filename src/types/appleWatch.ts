export const languages = { 'zh-Hans': '简体中文', en: '英语', de: '德语', es: '西班牙语', fr: '法语',
  it: '意大利语', nl: '荷兰语', pl: '波兰语', 'pt-BR': '巴西葡萄牙语' }
export const categories = { ESSENTIALS: '经典', NATURE: '自然', SPORT: '运动', ART: '艺术',
  ANIMALS: '动物', SEASONAL: '节日', PRODUCTIVITY: '效率' }
export const states = { DRAFT: '草稿', REVIEWING: '审核中', REJECTED: '已驳回', APPROVED: '待发布', RELEASED: '已发布过' }
export const actions = { SUBMIT: '提交审核', APPROVE: '审核通过', REJECT: '驳回', PUBLISH: '发布商品',
  UNLIST: '下架', RESTORE: '恢复版本' }
export const kinds = { NATIVE: '原生', PHOTOS: '照片', WIDGET: '小组件' }
export const events: Record<string, string> = { DETAIL: '查看详情', FAVORITE: '收藏', GRANTED: '获得下载许可',
  DOWNLOADED: '交付原包', VERIFIED: '校验通过', ADD_STARTED: '发起添加', SYSTEM_ADDED: '系统添加成功',
  CANCELLED: '取消添加', INCOMPATIBLE: '不兼容', DENIED: '拒绝添加', FAILED: '添加失败' }

export type Action = keyof typeof actions
export type Copy = { name: string; description: string }
export type Work = { id: number; name: string; creatorId: number; garminAppId?: number | null }
export type Picture = { slot: number; sha256: string; mime: 'image/png' | 'image/jpeg' }
export interface Draft {
  offerId?: number
  revision: number
  sourceRef: string | null
  accessType: 'FREE' | 'PREMIUM'
  category: keyof typeof categories
  minimumWatchOS: string
  models: number[]
  translations: Record<string, Copy>
}
export interface Offer extends Omit<Draft, 'revision' | 'sourceRef' | 'offerId'> {
  id: number
  workId: number
  version: number
  faceType: keyof typeof kinds
  faceFamily: string
  gallery: Picture[]
  widgets: string[]
  previewSha: string
}
export interface Edition {
  offer: Offer
  revision: number
  latestVersion: number
  publishedVersion?: number | null
  state: keyof typeof states
  sourceRef?: string | null
  sha256: string
  bytes: number
  authorId: number
  createdAt: string
}
export interface Layout { revision: number; banners: number[]; recommendations: number[]; restoredFrom?: number }
export interface Insights {
  audience: {
    active: number; premium: number; linkedGarmin: number; linkedPremium: number
    previous: number; returning: number; startedFree: number; becamePremium: number
  }
  favorites: { viewedPairs: number; favoritedPairs: number }
  results: {
    faceType: Offer['faceType']; downloads: number; attempts: number; added: number
    cancelled: number; denied: number; incompatible: number; failed: number
  }[]
}
export interface Overview {
  offers: Edition[]
  published: Offer[]
  history: Layout[]
  models: { id: number; name: string; maximumWatchOS?: string | null }[]
  visible: boolean
  visibilityHistory: { revision: number; visible: boolean; actorId: number; note: string; createdAt: string }[]
  metrics: { offerId: number; kind: string; membership: string; count: number }[]
  feedback: { offerId: number; version: number; message: string; createdAt: string }[]
}
export interface History {
  versions: Edition[]
  audit: { version: number; operation: Action | 'DRAFT'; actorId: number; note: string; createdAt: string }[]
}
