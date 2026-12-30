<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '@/store/user'
import { appleWatch } from '@/api/appleWatch'
import { events, kinds, states, type Edition, type Overview, type History } from '@/types/appleWatch'
import { message, nameOf } from './operations'
import HomeEditor from './HomeEditor.vue'
import CatalogVisibility from './CatalogVisibility.vue'
import CatalogInsights from './CatalogInsights.vue'
import DraftEditor from './DraftEditor.vue'
import BatchImport from './BatchImport.vue'
import ReviewDialog from './ReviewDialog.vue'
import Preview from './Preview.vue'

const route = useRoute()
const user = useUserStore()
const section = computed(() => String(route.params.section))
const data = ref<Overview>()
const history = ref<History>()
const editing = ref<{ current?: Edition }>()
const batch = ref(false)
const search = ref('')
const state = ref('')
const page = ref(1)
const limit = 12
const busy = ref(false)
const error = ref('')
const notice = ref('')
let generation = 0
const filtered = computed(() => {
  const q = search.value.toLowerCase().trim()
  return (data.value?.offers || []).filter(row => {
    if (state.value === 'LIVE' ? !row.publishedVersion : state.value && row.state !== state.value) return false
    return [row.offer.id, row.offer.workId, row.offer.faceFamily, row.sourceRef, ...Object.values(row.offer.translations).map(c => c.name)]
      .some(value => String(value || '').toLowerCase().includes(q))
  })
})
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / limit)))
const current = computed(() => filtered.value.slice((page.value-1)*limit, page.value*limit))
const names = computed(() => new Map(data.value?.offers.map(row => [row.offer.id, nameOf(row)])))
const metrics = computed(() => (data.value?.metrics || []).filter(item => !search.value ||
  (names.value.get(item.offerId) + ' ' + item.offerId).includes(search.value.trim())))
const labels: Record<string,string> = { GUEST: '访客', FREE: '普通用户', PREMIUM: 'Premium' }

async function reload(info = '') {
  const id = ++generation
  history.value = undefined
  editing.value = undefined
  batch.value = false
  data.value = undefined
  notice.value = info
  error.value = ''
  busy.value = true
  try {
    const result = await appleWatch.overview()
    if (id === generation) {
      data.value = result
      page.value = Math.min(page.value, pages.value)
    }
  } catch (e) { if (id === generation) error.value = message(e) }
  finally { if (id === generation) busy.value = false }
}
async function review(id: number) {
  const request = generation
  busy.value = true
  error.value = ''
  try {
    const result = await appleWatch.history(id)
    if (!result.versions.length) throw new Error('找不到商品版本，请刷新')
    if (request === generation) history.value = result
  } catch (e) { if (request === generation) error.value = message(e) }
  finally { if (request === generation) busy.value = false }
}
watch([section, () => user.token], () => {
  search.value = ''
  state.value = ''
  page.value = 1
  void reload()
}, { immediate: true })
watch([state,search], () => { page.value = 1 })
</script>

<template>
  <main class="apple-operations">
    <header>
      <div>
        <h1>Apple Watch · {{ section === 'catalog' ? '商品与审核' : section === 'home' ? '首页运营' : '数据与反馈' }}</h1>
        <small v-if="data">{{ data.visible ? '客户端入口已开放' : '客户端入口已关闭' }}　{{ data.published.length }} 款在架 · {{ data.offers.filter(item => item.state === 'REVIEWING').length }} 个待审版本</small>
      </div>
      <div class="line">
        <button :disabled="busy" @click="reload()">刷新</button>
        <button v-if="section === 'catalog'" :disabled="busy || !data" @click="batch = true">批量录入</button>
        <button v-if="section === 'catalog'" :disabled="busy || !data" class="primary" @click="editing = {}">录入商品</button>
      </div>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="notice" class="inset" role="status">{{ notice }}</p>
    <p v-if="busy && !data" class="empty" role="status">正在读取 Apple Watch 内容…</p>
    <template v-if="data">
      <section v-if="section === 'catalog'" class="panel">
        <header>
          <div class="line">
            <input v-model="search" type="search" aria-label="查找商品" placeholder="商品名、ID 或素材编号" />
            <select v-model="state" aria-label="版本状态">
              <option value="">全部状态</option><option value="LIVE">在架商品</option>
              <option v-for="(text,key) in states" :key="key" :value="key">{{ text }}</option>
            </select>
          </div>
          <small>共 {{ filtered.length }} 款 · 列表显示最新版本</small>
        </header>
        <div class="overflow">
          <table class="catalog-grid">
            <thead><tr><th>预览</th><th>商品与素材编号</th><th>类型与权益</th><th>最新版本</th><th>当前上架</th><th>操作</th></tr></thead>
            <tbody>
              <tr v-for="row in current" :key="row.offer.id">
                <td><Preview :offer="row.offer" /></td>
                <td><b>{{ nameOf(row) }}</b><br /><small>#{{ row.offer.id }} · {{ row.sourceRef || row.offer.translations.en.name }}</small></td>
                <td>{{ kinds[row.offer.faceType] }} · {{ row.offer.accessType === 'FREE' ? '免费' : 'Premium' }}<br /><small>watchOS {{ row.offer.minimumWatchOS }}+</small></td>
                <td>v{{ row.offer.version }} · {{ row.offer.version === row.publishedVersion ? '当前发布' : states[row.state] }}</td>
                <td><b v-if="row.publishedVersion" class="live">v{{ row.publishedVersion }}</b><small v-else>未上架</small></td>
                <td><div class="line">
                  <button :disabled="busy" @click="review(row.offer.id)">版本与审核</button>
                  <button :disabled="busy" @click="editing = {current:row}">新建版本</button>
                </div></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!filtered.length" class="empty">{{ search || state ? '没有符合条件的商品' : '还没有商品。录入首个 .watchface 原包开始审核。' }}</p>
        <footer v-if="pages > 1">
          <button :disabled="page === 1" @click="page--">上一页</button>{{ page }} / {{ pages }}
          <button :disabled="page === pages" @click="page++">下一页</button>
        </footer>
        <DraftEditor v-if="editing" :current="editing.current" :models="data.models" @close="editing=undefined"
          @saved="row => reload('已保存商品 #' + row.offer.id + ' 的草稿 v' + row.offer.version)" />
        <ReviewDialog v-if="history" :history="history" @close="history=undefined" @changed="reload" />
        <BatchImport v-if="batch" :offers="data.offers" @close="changed => { batch=false; if (changed) reload('批量录入已保存') }" />
      </section>
      <template v-else-if="section === 'home'">
        <HomeEditor :data="data" @changed="reload" />
        <CatalogVisibility :data="data" @changed="reload" />
      </template>
      <template v-else>
        <CatalogInsights />
        <section class="pair">
          <article class="panel">
            <header><h2>近 30 天活动</h2><input v-model="search" type="search" aria-label="筛选数据" placeholder="商品名称或 ID" /></header>
            <small>按事件计数。系统添加结果由客户端回报，下载和校验单独统计。</small>
            <div class="overflow"><table>
              <thead><tr><th>商品</th><th>事件</th><th>账号状态</th><th>次数</th></tr></thead>
              <tbody><tr v-for="(item,i) in metrics" :key="i"><td>{{ names.get(item.offerId) }} #{{ item.offerId }}</td>
                <td>{{ events[item.kind] || item.kind }}</td><td>{{ labels[item.membership] }}</td><td>{{ item.count }}</td></tr></tbody>
            </table></div>
            <p v-if="!metrics.length" class="empty">暂无活动记录</p>
          </article>
          <article class="panel">
            <h2>最新反馈</h2><small>展示最近 100 条</small>
            <div v-for="(item,i) in data.feedback" :key="i" class="inset">
              <b>{{ names.get(item.offerId) }} · #{{ item.offerId }} · v{{ item.version }}</b>
              <p>{{ item.message }}</p><small>{{ item.createdAt }}</small>
            </div>
            <p v-if="!data.feedback.length" class="empty">暂无反馈</p>
          </article>
        </section>
      </template>
    </template>
  </main>
</template>

<style lang="scss" src="./operations.scss"></style>
