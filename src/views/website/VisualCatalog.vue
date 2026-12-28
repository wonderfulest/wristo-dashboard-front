<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Refresh, Search } from '@element-plus/icons-vue'
import { applyVisualTags, inspectVisual, type VisualCard, type VisualFilter, type VisualPage, type VisualReference } from '@/api/visual-search'
import ReferenceSearch from './ReferenceSearch.vue'

const props = defineProps<{ pool: string; ids: number[] }>()
const diversity = defineModel<boolean>('diversity', { required: true })
const personal = defineModel<boolean>('personal', { required: true })
const emit = defineEmits<{ add: [id: number] }>()
const labels: Record<string, string> = {
  digital: '数字', analog: '指针', hybrid: '混合', business: '商务', outdoor: '户外', sport: '运动',
  retro: '复古', minimal: '极简', illustrated: '插画', classic: '经典', photographic: '摄影',
  decorative: '装饰', tech: '科技', monochrome: '单色', blue: '蓝', cyan: '青', purple: '紫',
  red: '红', pink: '粉', orange: '橙', yellow: '黄', green: '绿', low: '低', medium: '中', high: '高',
  'time-only': '时间为主', 'top-bottom': '上下分区', split: '左右分区', radial: '环形',
  bottom: '底部', top: '顶部', center: '居中', unknown: '未确定', office: '办公', formal: '正式场合',
  hiking: '徒步', training: '训练', travel: '旅行', running: '跑步', everyday: '日常', leisure: '休闲',
  'legacy-hero': '仅有旧版主图', 'uncertain-display': '时间类型待确认', 'display-conflict': '时间类型有冲突',
  'few-tags': '可靠标签不足 3 个', 'uncertain-style': '风格待确认', 'uncertain-layout': '布局待确认',
  'visual-check': '部分标签有待核对，已暂停采用', placeholder: '疑似占位图，不参与商城视觉检索',
}
const options: { key: keyof VisualFilter; title: string; choices: string[] }[] = [
  { key: 'display', title: '时间类型', choices: ['digital', 'analog', 'hybrid'] },
  { key: 'style', title: '设计风格', choices: ['business', 'outdoor', 'sport', 'retro', 'minimal', 'illustrated', 'classic', 'photographic', 'decorative', 'tech'] },
  { key: 'color', title: '配色', choices: ['monochrome', 'blue', 'cyan', 'purple', 'red', 'pink', 'orange', 'yellow', 'green'] },
  { key: 'density', title: '信息密度', choices: ['low', 'medium', 'high'] },
  { key: 'layout', title: '数据布局', choices: ['time-only', 'top-bottom', 'split', 'radial', 'bottom', 'top', 'center', 'unknown'] },
  { key: 'scene', title: '使用场景', choices: ['office', 'formal', 'hiking', 'training', 'travel', 'running', 'everyday', 'leisure'] },
  { key: 'readability', title: '可读性', choices: ['high', 'medium', 'low'] },
]
const readabilityLabels: Record<string, string> = { high: '80 分及以上', medium: '65–79 分', low: '低于 65 分' }
const text = ref(''), state = ref(''), all = ref(false), filter = ref<VisualFilter>({})
const page = ref(1), refresh = ref(0), loading = ref(false), failed = ref(false), applying = ref(false)
const result = ref<VisualPage>()
const seed = ref<VisualCard>()
const reference = ref<VisualReference>()
const untagged = ref(false)
const summary = ref<HTMLElement>()
let scrollToMatches = false
const detail = ref<VisualCard>()
const detailRevision = ref('')
const drawer = ref(false)
const poolIds = computed(() => new Set(props.ids))
const stats = computed(() => {
  const r = result.value
  if (!r) return []
  return [
    { key: '', title: '已分析 / 上架', count: r.indexed + ' / ' + r.total },
    { key: 'identical', title: '图片相同', count: r.identical },
    { key: 'near', title: '设计近似', count: r.near },
    { key: 'review', title: '待复核', count: r.review },
    { key: 'held', title: '暂缓采用', count: r.held ?? 0 },
    { key: 'missing', title: '未建索引', count: r.total - r.indexed },
  ]
})
const translate = (key: string) => labels[key] || key
const percent = (score: number) => Math.round(score * 100) + '%'
const styles = computed(() => Object.entries(result.value?.styles ?? {}).sort((a, b) => b[1] - a[1]))
function toggleFacet(key: 'display' | 'style', value: string) {
  filter.value[key] = filter.value[key] === value ? undefined : value
}
function reset() {
  state.value = text.value = ''
  filter.value = {}
  seed.value = undefined
  reference.value = undefined
  untagged.value = false
  page.value = 1
}
function photo(value: VisualReference) {
  reset()
  scrollToMatches = true
  reference.value = value
}
function similar(card: VisualCard) {
  reset()
  scrollToMatches = true
  seed.value = card
  drawer.value = false
}
function show(card: VisualCard) {
  detail.value = card
  detailRevision.value = result.value?.revision ?? ''
  drawer.value = true
}
function add(card: VisualCard) {
  emit('add', card.appId)
}
const idsKey = computed(() => all.value ? null : props.ids.join(','))
watch([all, () => props.pool], () => {
  const image = reference.value
  reset()
  reference.value = image
})
watch(state, value => {
  if (value === 'review' || value === 'held') untagged.value = false
  if (value === 'missing') {
    seed.value = reference.value = undefined
    untagged.value = false
    filter.value = {}
  }
})
watch(page, value => { if (value > 1) scrollToMatches = true })
watch(untagged, value => { if (value) scrollToMatches = true })
const inputs = [text, state, filter, seed, idsKey, reference, untagged]
watch(inputs, () => { page.value = 1 }, { deep: true })
watch([...inputs, page, refresh], (_, __, onCleanup) => {
  const controller = new AbortController()
  loading.value = true
  failed.value = false
  const timer = window.setTimeout(async () => {
    try {
      const values = Object.fromEntries(Object.entries(filter.value).filter(([, v]) => !!v))
      const response = await inspectVisual({
        appIds: all.value ? null : props.ids, state: state.value, text: text.value.trim(), page: page.value,
        similarTo: seed.value?.appId, filter: Object.keys(values).length ? values : undefined,
        probe: reference.value?.probe, untagged: untagged.value,
      }, controller.signal)
      if (controller.signal.aborted) return
      result.value = response
      if (scrollToMatches) {
        scrollToMatches = false
        await nextTick()
        if (!controller.signal.aborted && window.innerWidth <= 780)
          summary.value?.scrollIntoView({ block: 'start' })
      }
    } catch {
      if (!controller.signal.aborted) failed.value = true
    } finally {
      if (!controller.signal.aborted) loading.value = false
    }
  }, 180)
  onCleanup(() => {
    controller.abort()
    clearTimeout(timer)
  })
}, { immediate: true, deep: true })

async function apply(card: VisualCard) {
  const revision = detailRevision.value
  if (!revision || revision !== result.value?.revision || !card.profile || applying.value) return
  const confirmed = await ElMessageBox.confirm(
    '立即为「' + card.name + '」写入 ' + card.profile.tags.join('、') + '。该操作会更新商品，独立于首页草稿。',
    '采用视觉标签', { confirmButtonText: '写入商品', cancelButtonText: '取消', type: 'warning' },
  ).then(() => true).catch(() => false)
  if (!confirmed) return
  applying.value = true
  try {
    card.existing = await applyVisualTags(card.appId, revision)
    ElMessage.success('商品标签已更新')
    if (untagged.value) {
      if (page.value > 1 && result.value?.items.length === 1) page.value--
      drawer.value = false
      refresh.value++
    }
  } catch {
    drawer.value = false
    refresh.value++
  } finally {
    applying.value = false
  }
}
</script>

<template>
  <section class="visual" aria-label="视觉搜索与分类">
    <div class="heading">
      <div class="scope">
        <el-radio-group v-model="all" aria-label="分析范围">
          <el-radio-button :value="false">当前池 · {{ pool }}</el-radio-button>
          <el-radio-button :value="true">全部上架表盘</el-radio-button>
        </el-radio-group>
        <el-button :icon="Refresh" circle title="刷新索引状态" aria-label="刷新索引状态" @click="refresh++" />
        <ReferenceSearch v-if="result?.upload" @search="photo" />
      </div>
      <div class="toggles">
        <el-tooltip content="每日选品跨栏目排除同图，优先避开近似款，每栏同风格优先不超过 2 款、同色系 3 款。候选不足时放宽，始终排除同图。">
          <label>视觉多样性 <el-switch v-model="diversity" aria-label="视觉多样性" /></label>
        </el-tooltip>
        <el-tooltip content="国际站登录用户按近期喜欢和不喜欢调整当日栏目内顺序。发布配置后生效。">
          <label>偏好排序 <el-switch v-model="personal" aria-label="偏好排序" /></label>
        </el-tooltip>
      </div>
    </div>
    <p class="hint">两个开关随首页草稿发布。同图和近似按当前范围内的应用计数。「暂缓采用」包含在「待复核」内，点击表盘查看原因。</p>
    <el-alert v-if="failed" type="error" title="无法读取视觉数据，请刷新重试" :closable="false" />
    <el-alert v-else-if="result?.invalid" type="warning" :closable="false"
      :title="result.enabled ? '新索引校验失败，正在展示上次结果，标签写入已暂停' : '索引不可用，请检查数据文件和版本'" />
    <el-empty v-if="result && !result.enabled" description="尚未载入视觉索引，首页仍沿用原选品规则" />
    <div v-else v-loading="loading" class="catalog" :aria-busy="loading">
      <div class="metrics">
        <button v-for="stat in stats" :key="stat.key" type="button" :aria-pressed="state === stat.key"
          @click="state = state === stat.key ? '' : stat.key">
          <span>{{ stat.title }}</span><strong>{{ stat.count }}</strong>
        </button>
      </div>
      <div v-if="result?.indexed" class="distribution" aria-label="已分析表盘分布">
        <span>{{ all ? '全库' : '池内' }}分布</span>
        <button v-for="key in ['digital','analog','hybrid']" :key="key" type="button" class="facet"
          :aria-pressed="filter.display === key" @click="toggleFacet('display', key)">
          <i :class="key" />{{ translate(key) }} {{ result.displays?.[key] || 0 }}
        </button>
        <span class="kinds">{{ styles.length }} 种风格</span>
        <button v-for="[name, count] in styles.slice(0, 3)" :key="name" type="button" class="facet"
          :aria-pressed="filter.style === name" @click="toggleFacet('style', name)">
          {{ translate(name) }} {{ percent(count / result.indexed) }}
        </button>
      </div>
      <div class="catalog-filters">
        <el-input v-model="text" :prefix-icon="Search" clearable placeholder="名称、App ID 或标签" aria-label="搜索表盘" />
        <el-select v-for="o in options" :key="o.key" v-model="filter[o.key]" :placeholder="o.title"
          :aria-label="o.title" :disabled="state === 'missing'" clearable>
          <el-option v-for="k in o.choices" :key="k" :value="k" :label="o.key === 'readability' ? readabilityLabels[k] : translate(k)" />
        </el-select>
        <el-button link type="primary" @click="reset">重置</el-button>
      </div>
      <div ref="summary" class="summary">
        <el-checkbox v-model="untagged" :disabled="!!result?.invalid || ['missing','review','held'].includes(state)">
          仅看可补标签
        </el-checkbox>
        <span v-if="reference" class="photo">
          <img :src="reference.preview" alt="本次参考图" />
          <el-tag closable @close="reference = undefined">按图片相似度排序</el-tag>
        </span>
        <el-tag v-if="seed" closable @close="seed = undefined">相似于 {{ seed.name }} · {{ seed.appId }}</el-tag>
        <span>匹配 {{ result?.matched || 0 }} 款</span>
        <span v-if="result?.generated">分析于 {{ new Date(result.generated).toLocaleString('zh-CN', { hour12: false }) }}</span>
      </div>
      <div v-if="result?.items.length" class="tiles">
        <article v-for="card in result.items" :key="card.appId" :data-app-id="card.appId">
          <button type="button" class="dial" @click="show(card)">
            <span v-if="card.similarity != null" class="peer">{{ percent(card.similarity) }} {{ card.ambientMatch ? '息屏匹配' : '相似' }}</span>
            <span v-else-if="card.peer" class="peer">{{ card.peer.exact ? '同图' : '近似' }} · {{ card.peer.appId }}</span>
            <img v-if="card.image" :src="card.image" loading="lazy" :alt="card.name" />
            <span v-else>缺少原图</span>
            <img v-if="card.peer" class="second" :src="card.peer.image" loading="lazy" :alt="card.peer.name" />
          </button>
          <button class="name" type="button" @click="show(card)" :title="card.name">{{ card.name || card.appId }}</button>
          <div class="meta">
            <span>{{ card.appId }}</span>
            <span v-if="!card.profile">未建索引</span>
            <span v-else-if="card.source === 'hero'">旧版主图</span>
            <span v-else-if="card.profile.reviewNote" class="attention">暂缓采用</span>
            <span v-else-if="card.profile.review.length" class="attention">待复核</span>
          </div>
          <div v-if="card.profile" class="attributes">
            <span>{{ translate(card.profile.display) }} · {{ translate(card.profile.style) }} · {{ translate(card.profile.density) }}密度</span>
            <span class="palette"><i v-for="c in card.profile.palette" :key="c" :style="{ background: c }" :title="c" /></span>
          </div>
          <div class="actions">
            <el-button v-if="card.profile" link type="primary" @click="similar(card)">找相似</el-button>
            <el-button v-else link @click="show(card)">查看详情</el-button>
            <span v-if="card.profile?.review.includes('placeholder')">占位图</span>
            <el-button v-else-if="!poolIds.has(card.appId)" link type="primary" @click="add(card)">加入当前池</el-button>
            <span v-else>已在池中</span>
          </div>
        </article>
      </div>
      <el-empty v-else-if="result && !loading" :description="!all && !ids.length ? '当前池为空，可从全部上架表盘选入' : '暂无匹配表盘'" />
      <el-pagination v-if="result && result.matched > 24" v-model:current-page="page" :total="result.matched"
        :page-size="24" layout="prev,pager,next" :pager-count="5" />
    </div>
    <el-drawer v-model="drawer" :title="detail?.name || '视觉详情'" size="min(480px, 100vw)" append-to-body>
      <template v-if="detail">
        <div class="compare">
          <figure>
            <img v-if="detail.image" :src="detail.image" :alt="detail.name" />
            <figcaption>{{ detail.appId }} · {{ detail.source === 'hero' ? '主图' : '原图' }}</figcaption>
          </figure>
          <figure v-if="detail.peer">
            <img :src="detail.peer.image" :alt="detail.peer.name" />
            <figcaption>{{ detail.peer.appId }} · {{ detail.peer.exact ? '文件相同' : percent(detail.peer.similarity) + ' 相似' }}</figcaption>
          </figure>
        </div>
        <template v-if="detail.profile">
          <p v-if="detail.peer">{{ detail.peer.name }} · 仅作对照，不会自动移除商品。</p>
          <p v-if="detail.ambientMatch">本次参考图匹配了息屏预览。下方标签和配色来自亮屏表盘。</p>
          <dl>
            <dt>时间与风格</dt><dd>{{ translate(detail.profile.display) }} · {{ translate(detail.profile.style) }}</dd>
            <dt>信息密度</dt><dd>{{ translate(detail.profile.density) }} · {{ translate(detail.profile.layout) }}</dd>
            <dt>分析依据</dt><dd>{{ detail.profile.basis === 'geometry' ? '图片与发布布局' : '图片估算' }}</dd>
            <dt>时间可读性</dt><dd>{{ detail.profile.readability }} / 100 · {{ detail.profile.region === 'clock' ? '时间区' : detail.profile.region === 'center' ? '表盘中心' : '全盘' }}估算</dd>
            <dt>适用场景</dt><dd>{{ detail.profile.scenes.map(translate).join('、') }}</dd>
            <dt>主色与配色</dt><dd class="palette">{{ detail.profile.palette[0]?.toUpperCase() }}<i v-for="c in detail.profile.palette" :key="c" :style="{ background: c }" :title="c" /></dd>
            <dt>色系</dt><dd>{{ translate(detail.profile.color) }} · 按表盘彩色区域估算</dd>
            <dt>商品已有标签</dt><dd>{{ detail.existing.join(' · ') || '暂无视觉标签' }}</dd>
            <dt>建议标签</dt><dd>{{ detail.profile.tags.join(' · ') || '仅供检索' }}</dd>
          </dl>
          <el-alert v-if="detail.profile.review.length" :title="detail.profile.review.map(translate).join('、')"
            :description="detail.profile.reviewNote" type="warning" :closable="false" />
          <div class="actions">
            <el-button @click="similar(detail)">找相似表盘</el-button>
            <el-button v-if="!result?.invalid && result?.revision === detailRevision && !detail.existing.length && detail.source === 'raw' && !detail.profile.review.length"
              type="primary" :loading="applying" @click="apply(detail)">采用建议标签</el-button>
          </div>
        </template>
        <el-empty v-else description="没有匹配当前图片的视觉记录" />
      </template>
    </el-drawer>
  </section>
</template>

<style scoped>
.visual { color: var(--el-text-color-primary); padding: 4px 0 24px; }
.heading, .scope, .toggles, .toggles label, .actions, .meta, .attributes, .summary, .palette, .compare {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
}
.heading, .actions, .meta, .attributes { justify-content: space-between; }
.toggles { gap: 22px; font-size: 14px; }
.hint, .summary, .meta, .actions span, figcaption { color: var(--el-text-color-secondary); font-size: 12px; }
.hint { margin: 8px 0 16px; line-height: 1.6; }
.catalog { min-height: 230px; container-type: inline-size; }
.metrics { display: grid; grid-template-columns: minmax(154px, 1.5fr) repeat(5, minmax(0, 1fr)); gap: 8px; margin-bottom: 16px; }
.metrics button, .dial, .name, .facet { border: none; background: transparent; color: inherit; font: inherit; cursor: pointer; padding: 0; }
.distribution { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--el-text-color-regular); margin: -6px 0 10px; }
.distribution span { color: var(--el-text-color-secondary); }
.kinds { border-left: 1px solid var(--el-border-color); padding-left: 14px; }
.facet { min-height: 28px; white-space: nowrap; }
.facet:hover, .facet[aria-pressed="true"] { color: var(--el-color-primary); text-decoration: underline; text-underline-offset: 4px; }
.facet i { display: inline-block; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; background: var(--el-color-primary); }
.facet .analog { background: #b37337; }
.facet .hybrid { background: #6375aa; }
.metrics button { text-align: left; padding: 12px 16px; background: var(--el-fill-color-light); border: 1px solid transparent; border-radius: 6px; }
.metrics span { font-size: 13px; }
.metrics strong { display: block; font-size: 22px; margin-top: 4px; font-variant-numeric: tabular-nums; }
.metrics button:hover, .metrics button[aria-pressed="true"] { color: var(--el-color-primary); border-color: var(--el-color-primary-light-5); background: var(--el-color-primary-light-9); }
.catalog-filters { display: grid; grid-template-columns: 1.75fr repeat(7,minmax(0,1fr)) auto; gap: 8px; }
.catalog-filters .el-input, .catalog-filters .el-select { min-width: 0; width: 100%; }
@container (max-width: 960px) {
  .catalog-filters { grid-template-columns: repeat(4,minmax(0,1fr)); }
}
@container (max-width: 570px) {
  .distribution { display: grid; grid-template-columns: repeat(4,auto); font-size: 12px; gap: 0 5px; }
  .kinds { border-left: 0; padding: 0; }
  .catalog-filters { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .catalog-filters .el-input { grid-column: 1/-1; }
  .catalog-filters .el-button { grid-column: 1/-1; justify-self: end; }
}
.summary { margin: 14px 0; scroll-margin-top: 76px; }
.summary .el-checkbox { margin-right: 6px; height: auto; }
.photo { display: inline-flex; align-items: center; gap: 6px; }
.photo img { width: 38px; height: 38px; border-radius: 50%; }
.summary span:last-child { margin-left: auto; }
.tiles { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(min(224px, 100%), 1fr)); }
article { padding: 12px; min-width: 0; border: 1px solid var(--el-border-color-light); border-radius: 10px; }
.dial { display: flex; align-items: center; justify-content: center; width: 100%; min-height: 164px; gap: 8px; position: relative; border-radius: 6px; background: var(--el-fill-color-light); }
.dial img { width: min(78%, 148px); aspect-ratio: 1; object-fit: contain; border-radius: 50%; }
.dial:has(.second) img { width: 45%; }
.peer { position: absolute; top: 6px; left: 8px; font-size: 12px; color: var(--el-color-primary-dark-2); background: var(--el-fill-color-blank); padding: 3px 6px; border-radius: 4px; }
.name { display: block; font-weight: 600; margin: 14px 0 5px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.name:hover { color: var(--el-color-primary); }
.attributes { margin: 10px 0 0; font-size: 12px; color: var(--el-text-color-regular); }
.attention { color: var(--el-color-warning-dark-2); }
.palette { gap: 3px; }
.palette i { display: inline-block; border-radius: 50%; width: 13px; height: 13px; border: 1px solid rgba(127,127,127,.24); }
.actions { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--el-border-color-lighter); }
.el-pagination { justify-content: center; margin-top: 24px; }
.compare { align-items: flex-start; justify-content: center; flex-wrap: nowrap; }
figure { margin: 0; max-width: 220px; min-width: 0; text-align: center; }
figure img { width: 100%; aspect-ratio: 1; object-fit: contain; }
dl { display: grid; grid-template-columns: 100px 1fr; gap: 18px 8px; margin: 24px 0; font-size: 14px; }
dt { color: var(--el-text-color-secondary); }
dd { margin: 0; overflow-wrap: anywhere; }
dd.palette { gap: 8px; }
dd.palette i { width: 22px; height: 22px; }
@media (max-width: 1200px) {
  .metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 780px) {
  .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .metrics button { padding: 10px; }
  .metrics strong { font-size: 18px; }
}
</style>
