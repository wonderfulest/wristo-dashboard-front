<template>
  <section class="card-editor">
    <el-divider content-position="left">iOS 热门分类卡片</el-divider>
    <p class="hint">随 App 主题切换两套效果，独立于共用 Hero / Banner。封面建议 1200 × 1080，上方留出约 30% 文字区域；场景和表盘合成在图片中，不要加入分类文字或箭头。</p>
    <el-form-item label="中文简介"><el-input :model-value="modelValue.subtitleI18n?.zh || ''" maxlength="100" show-word-limit @update:model-value="setSubtitle('zh', $event)" /></el-form-item>
    <el-form-item label="英文简介"><el-input :model-value="modelValue.subtitleI18n?.en || ''" maxlength="100" show-word-limit @update:model-value="setSubtitle('en', $event)" /></el-form-item>
    <el-form-item label="分类图标">
      <el-select :model-value="modelValue.icon || 'grid'" @update:model-value="patch({ icon: $event })">
        <el-option v-for="icon in icons" :key="icon.value" :value="icon.value" :label="icon.label" />
      </el-select>
    </el-form-item>
    <div class="themes">
      <section v-for="theme in themes" :key="theme.key" class="theme-panel">
        <h4>{{ theme.label }}</h4>
        <ImageUpload :model-value="imageId(theme.key)" :preview-url="ownImageUrl(theme.key)" aspect-code="category_card" :max-size-m-b="2"
          @update:model-value="setImageId(theme.key, $event)" @uploaded="setImage(theme.key, $event)" @uploading="setUploading(theme.key, $event)" />
        <div class="setting"><span>文字颜色</span><el-color-picker :model-value="textColor(theme.key)" :show-alpha="false" @update:model-value="setColor(theme.key, $event)" /></div>
        <div class="setting"><span>顶部遮罩</span><el-slider :model-value="opacity(theme.key)" :min="0" :max="0.8" :step="0.05" @update:model-value="setOpacity(theme.key, $event)" /></div>
        <p class="hint">未上传时{{ theme.key === 'light' ? '复用深色图' : '复用浅色图' }}；两张均为空则使用原有封面。</p>
      </section>
    </div>
    <div class="preview-toolbar"><strong>卡片预览</strong><el-radio-group v-model="language" size="small"><el-radio-button value="zh">中文</el-radio-button><el-radio-button value="en">English</el-radio-button></el-radio-group></div>
    <div class="themes">
      <div v-for="theme in themes" :key="theme.key" class="preview-surface" :class="theme.key">
        <div class="card-preview" :style="{ color: textColor(theme.key) }">
          <img v-if="previewUrl(theme.key)" :src="previewUrl(theme.key)" alt="分类封面预览" />
          <div class="shade" :style="{ background: `linear-gradient(to bottom, rgba(0,0,0,${opacity(theme.key)}), transparent 65%)` }" />
          <div class="copy"><div class="title"><el-icon><component :is="selectedIcon" /></el-icon><strong>{{ nameI18n?.[language] || name || '分类名称' }}</strong><span v-if="count != null" class="count">{{ approximateCount(count) }}</span></div><p>{{ modelValue.subtitleI18n?.[language] || modelValue.subtitleI18n?.en || modelValue.subtitleI18n?.zh }}</p></div>
          <span class="arrow">›</span>
        </div>
        <span class="preview-label">{{ theme.label }}</span>
      </div>
    </div>
    <p class="hint">预览用于检查构图与文字对比度；图标在 iOS 使用对应系统图标。保存分类后生效。</p>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Watch, DataLine, Histogram, Present, CopyDocument, Star, MagicStick, Picture, Grid } from '@element-plus/icons-vue'
import ImageUpload from '@/components/common/ImageUpload.vue'
import type { CategoryCardStyle } from '@/types/category'
import type { ImageVO } from '@/types/image'
const props = defineProps<{ modelValue: CategoryCardStyle; name: string; nameI18n?: Record<string, string>; count?: number | null; lightImage?: ImageVO | null; darkImage?: ImageVO | null; fallbackUrl?: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: CategoryCardStyle): void; (e: 'uploading', value: boolean): void }>()
type Theme = 'light' | 'dark'
const themes: {key: Theme; label: string}[] = [{key: 'light', label: '浅色主题'}, {key: 'dark', label: '深色主题'}]
const icons = [{value:'watch',label:'经典腕表',component:Watch},{value:'pulse',label:'潮流脉动',component:DataLine},{value:'data',label:'丰富数据',component:Histogram},{value:'gift',label:'节日礼物',component:Present},{value:'layers',label:'极简层次',component:CopyDocument},{value:'planet',label:'星系',component:Star},{value:'sparkles',label:'幻想',component:MagicStick},{value:'mountain',label:'风景',component:Picture},{value:'grid',label:'通用分类',component:Grid}]
const selectedIcon = computed(() => icons.find(i => i.value === props.modelValue.icon)?.component || Grid)
const language = ref('zh')
const images = ref<{light?: ImageVO | null; dark?: ImageVO | null}>({})
watch(() => [props.lightImage, props.darkImage], () => { images.value = { light: props.lightImage, dark: props.darkImage } }, { immediate: true })
const uploads = ref({light: false, dark: false})
const setUploading = (theme: Theme, value: boolean) => { uploads.value[theme] = value; emit('uploading', uploads.value.light || uploads.value.dark) }
const patch = (value: Partial<CategoryCardStyle>) => emit('update:modelValue', { ...props.modelValue, ...value })
const imageId = (theme: Theme) => props.modelValue[theme === 'light' ? 'lightImageId' : 'darkImageId']
const setImageId = (theme: Theme, id?: number) => { patch({[`${theme}ImageId`]: id}); if (!id) images.value[theme] = null }
const setImage = (theme: Theme, image: ImageVO) => { images.value[theme] = image }
const ownImageUrl = (theme: Theme) => imageId(theme) ? (images.value[theme]?.formats?.medium?.url || images.value[theme]?.url || images.value[theme]?.previewUrl || '') : ''
const previewUrl = (theme: Theme) => ownImageUrl(theme) || ownImageUrl(theme === 'light' ? 'dark' : 'light') || props.fallbackUrl || ''
const textColor = (theme: Theme) => props.modelValue[theme === 'light' ? 'lightTextColor' : 'darkTextColor'] || '#FFFFFF'
const opacity = (theme: Theme) => props.modelValue[theme === 'light' ? 'lightOverlayOpacity' : 'darkOverlayOpacity'] ?? 0.35
const setColor = (theme: Theme, color: string | null) => patch({[`${theme}TextColor`]: color || '#FFFFFF'})
const setOpacity = (theme: Theme, value: number | number[]) => patch({[`${theme}OverlayOpacity`]: Number(value)})
const setSubtitle = (lang: string, text: string) => patch({ subtitleI18n: {...props.modelValue.subtitleI18n, [lang]: text} })
const approximateCount = (count: number) => { const step = count >= 1000 ? 1000 : count >= 100 ? 100 : count >= 10 ? 10 : 1; return (Math.floor(count / step) * step).toLocaleString() + (count >= 10 ? '+' : '') }
</script>
<style scoped>
.hint { color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.7; }
.themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.theme-panel { padding: 16px; border: 1px solid var(--el-border-color); border-radius: 8px; }
h4 { margin: 0 0 12px; }
.setting { display:flex; align-items:center; gap:18px; margin-top:12px; font-size:13px; }
.setting > span { flex-shrink:0; }
.setting .el-slider { flex:1; margin: 0 10px; }
.preview-toolbar { display:flex; align-items:center; justify-content:space-between; margin:20px 0 12px; }
.preview-surface { padding:16px; border-radius:12px; background:#f0eefb; }
.preview-surface.dark { background:#101018; }
.preview-label { display:block; text-align:center; color:#767482; font-size:12px; margin-top:10px; }
.card-preview { container-type:inline-size; position:relative; aspect-ratio:10 / 9; overflow:hidden; border-radius:18px; background:#384250; box-shadow:0 3px 12px #0002; border:1px solid #ffffff55; }
.card-preview > img, .shade { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.copy { position:absolute; inset:6.67cqw 6.67cqw auto; }
.title { display:flex; gap:3.33cqw; align-items:center; font-size:8.33cqw; }
.title strong { min-width:0; overflow-wrap:anywhere; line-height:1.15; }
.title .el-icon { flex-shrink:0; font-size:10cqw; }
.count { flex-shrink:0; font-size:6.1cqw; padding:1.67cqw 3.33cqw; border:1px solid #ffffff55; border-radius:30px; background:#ffffff26; }
.copy p { margin:3.89cqw 0 0; font-size:6.67cqw; line-height:1.3; overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.arrow { position:absolute; right:6.67cqw; bottom:6.67cqw; display:grid; place-items:center; width:16.67cqw; height:16.67cqw; border-radius:50%; background:#ffffff33; border:1px solid #ffffff66; font-size:13.33cqw; }
@media (max-width:600px) { .themes { grid-template-columns:1fr; } }
</style>
