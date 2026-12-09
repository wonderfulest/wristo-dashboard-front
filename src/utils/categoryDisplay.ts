import type { Category } from '@/types/category'
import type { ImageVO } from '@/types/image'
export const categoryImageUrl = (image?: ImageVO | null) => image?.url || image?.previewUrl || image?.formats?.thumbnail?.url || ''
export const categoryCover = (category: Category) => categoryImageUrl(category.hero) || categoryImageUrl(category.banner) || categoryImageUrl(category.cardLightImage) || categoryImageUrl(category.cardDarkImage)
