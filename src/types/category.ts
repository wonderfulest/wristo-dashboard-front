import type { ImageVO } from '@/types/image'

export interface CategoryCardStyle {
  lightImageId?: number
  darkImageId?: number
  subtitleI18n?: Record<string, string>
  icon?: string
  lightTextColor?: string
  darkTextColor?: string
  lightOverlayOpacity?: number
  darkOverlayOpacity?: number
}

export interface Category {
  nameZh?: string | null
  tagId?: number | null
  displayEnabled?: number
  tagStatus?: number | null
  cardStyle?: CategoryCardStyle | null
  cardLightImage?: ImageVO | null
  cardDarkImage?: ImageVO | null
  nameI18n?: Record<string, string> | null
  id: number
  name: string
  slug: string
  bannerId?: number | null
  banner?: ImageVO | null
  heroId?: number | null
  hero?: ImageVO | null
  sort: number
  isActive: number
  appCount?: number | null
}

export interface CategoryPageQuery {
  pageNum: number
  pageSize: number
  orderBy?: string
}

export interface CategoryPageData {
  pageNum: number
  pageSize: number
  total: number
  pages: number
  list: Category[]
}

export interface CreateCategoryDto {
  nameZh?: string
  sort?: number
  isActive?: number
  cardStyle?: CategoryCardStyle
  nameI18n?: Record<string, string>
  name?: string
  slug?: string
  heroId?: number | null
  bannerId?: number | null
}

export type ProductTagGroup = 'style' | 'function' | 'scene' | 'seasonal' | 'device' | 'meta' | string

export interface ProductTag {
  categoryId?: number | null
  displayEnabled?: boolean
  associatedCount?: number
  displayConfig?: Category | null
  nameZh?: string | null
  id: number
  name: string
  slug: string
  tagGroup: ProductTagGroup
  sort: number
  status: number
  description?: string | null
  appCount?: number | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface ProductTagPageQuery {
  displayEnabled?: boolean
  pageNum: number
  pageSize: number
  orderBy?: string
  keyword?: string
  tagGroup?: string
  status?: number
}

export interface ProductTagPageData {
  pageNum: number
  pageSize: number
  total: number
  pages: number
  list: ProductTag[]
}

export interface ProductTagMutationPayload {
  displayEnabled?: boolean
  displayConfig?: Partial<Category>
  nameZh?: string
  name: string
  slug: string
  tagGroup: string
  sort?: number
  status?: number
  description?: string
}

export interface ProductTagMergePreview {
  source: ProductTag
  target: ProductTag
  affectedProductCount: number
  overlapProductCount: number
  confirmationToken: string
}
