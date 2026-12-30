<script setup lang="ts">
import { computed, ref } from 'vue'
import { appleWatch } from '@/api/appleWatch'
import type { Layout, Overview } from '@/types/appleWatch'
import { layoutOf, message, move, validLayout } from './operations'
import Preview from './Preview.vue'

const props = defineProps<{ data: Overview }>()
const emit = defineEmits<{ changed: [message: string] }>()
const layout = ref(layoutOf(props.data.history[0]))
const pools = [
  { field: 'banners', name: '首页横幅', limit: 12 },
  { field: 'recommendations', name: '推荐池', limit: 100 },
] as const
const published = computed(() => new Map(props.data.published.map(offer => [offer.id,offer])))
const valid = (value: Layout) => validLayout(value, [...published.value.keys()])
const confirmation = ref<HTMLDialogElement>()
const restore = ref<Layout>()
const error = ref('')
const busy = ref(false)
const target = computed(() => restore.value || layout.value)
function append(event: Event, pool: number[]) {
  const input = event.target as HTMLSelectElement
  if (input.value && !pool.includes(Number(input.value))) pool.push(Number(input.value))
  input.value = ''
}
function confirm(row?: Layout) {
  error.value = ''
  restore.value = row
  confirmation.value?.showModal()
}
async function publish() {
  if (busy.value || !valid(target.value)) return
  busy.value = true
  try {
    await appleWatch.home(layout.value, restore.value?.revision)
    confirmation.value?.close()
    emit('changed', restore.value ? '已创建回滚版本' : 'Apple Watch 首页已更新')
  } catch (e) { error.value = message(e) }
  finally { busy.value = false }
}
</script>

<template>
  <section>
    <header>
      <div><h2>首页内容 · v{{ layout.revision }}</h2><small>仅可选择已上架的 Apple Watch 商品。横幅和推荐按列表顺序显示。</small></div>
      <button class="primary" :disabled="!valid(layout) || busy" @click="confirm()">发布首页</button>
    </header>
    <p v-if="!valid(layout)" role="alert">列表中有已下架商品，请移除后再发布。</p>
    <div class="pair">
      <article v-for="{field, name, limit} in pools" :key="field" class="panel">
        <label>{{ name }} · {{ layout[field].length }} / {{ limit }}
          <select value="" :disabled="layout[field].length >= limit" @change="append($event,layout[field])">
            <option value="">选择商品加入{{ name }}</option>
            <option v-for="offer in data.published" :key="offer.id" :disabled="layout[field].includes(offer.id)" :value="offer.id">
              #{{ offer.id }} · {{ offer.translations['zh-Hans'].name }} · v{{ offer.version }}
            </option>
          </select>
        </label>
        <p v-if="!layout[field].length" class="empty">尚未选择商品</p>
        <div v-for="(id,index) in layout[field]" :key="id" class="pool-row">
          <Preview v-if="published.get(id)" :offer="published.get(id)!" />
          <b>{{ index + 1 }} · {{ published.get(id)?.translations['zh-Hans'].name || '已下架 #' + id }}</b>
          <div class="line">
            <button :disabled="index===0" @click="move(layout[field], index, -1)">上移</button>
            <button :disabled="index+1===layout[field].length" @click="move(layout[field], index, 1)">下移</button>
            <button class="danger" @click="layout[field].splice(index,1)">移除</button>
          </div>
        </div>
      </article>
    </div>
    <article class="panel">
      <h3>发布历史</h3>
      <p v-if="!data.history.length" class="empty">尚无历史版本</p>
      <div v-for="row in data.history" :key="row.revision" class="pool-row">
        <span>v{{ row.revision }} {{ row.restoredFrom ? '· 恢复自 v' + row.restoredFrom : '' }}</span>
        <small>横幅 {{ row.banners.length }} · 推荐 {{ row.recommendations.length }}</small>
        <button v-if="row.revision !== layout.revision" :disabled="!valid(row)" @click="confirm(row)">
          {{ valid(row) ? '恢复此布局' : '含下架商品' }}
        </button><b v-else>当前发布</b>
      </div>
    </article>
    <dialog ref="confirmation" aria-labelledby="publish-heading" @cancel="busy && $event.preventDefault()">
      <h2 id="publish-heading">{{ restore ? '恢复首页 v' + restore.revision : '发布 Apple Watch 首页' }}</h2>
      <p>操作将创建 v{{ layout.revision + 1 }}，保留当前首页历史和商品版本。</p>
      <p v-for="{field, name} in pools" :key="field">
        <b>{{ name }}</b><br />{{ target[field].map(id => published.get(id)?.translations['zh-Hans'].name).join('、') || '空' }}
      </p>
      <p v-if="error" role="alert">{{ error }}</p>
      <footer><button :disabled="busy" @click="confirmation?.close()">取消</button>
        <button class="primary" :disabled="busy" @click="publish">{{ restore ? '确认恢复' : '确认发布' }}</button>
      </footer>
    </dialog>
  </section>
</template>
