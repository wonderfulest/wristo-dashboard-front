<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { appleWatch } from '@/api/appleWatch'
import { categories, languages, type Edition, type Overview, type Work } from '@/types/appleWatch'
import { draftOf, validateDraft, validateGallery, message } from './operations'
import Preview from './Preview.vue'

const props = defineProps<{ current?: Edition; models: Overview['models'] }>()
const emit = defineEmits<{ close: []; saved: [row: Edition] }>()
const doc = ref(draftOf(props.current))
const file = ref<File>()
const workId = ref('')
const linked = ref<Work>()
const pictures = ref<File[]>([])
const thumbnails = ref<string[]>([])
const clearGallery = ref(false)
const locale = ref('zh-Hans')
const busy = ref(false)
const error = ref('')
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
watch(pictures, (values, _, cleanup) => {
  const urls = values.map(value => URL.createObjectURL(value))
  thumbnails.value = urls
  cleanup(() => urls.forEach(url => URL.revokeObjectURL(url)))
})

async function linkWork() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (!/^[1-9]\d*$/.test(workId.value) || !Number.isSafeInteger(Number(workId.value)))
      throw new Error('请输入统一作品 ID')
    linked.value = await appleWatch.work(Number(workId.value))
  } catch (e) { error.value = message(e) }
  finally { busy.value = false }
}

function pickGallery(event: Event) {
  const input = event.target as HTMLInputElement
  const selected = Array.from(input.files || [])
  error.value = ''
  pictures.value = []
  try {
    validateGallery(selected)
    pictures.value = selected
  } catch (e) {
    error.value = message(e)
    input.value = ''
  }
}

function pick(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0]
}
async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const data = validateDraft(doc.value, file.value)
    if (workId.value && linked.value?.id !== Number(workId.value)) throw new Error('请先核对关联作品，或清空作品 ID')
    const gallery = clearGallery.value ? [] : pictures.value.length ? pictures.value : undefined
    emit('saved', await appleWatch.save(data, file.value, linked.value?.id, gallery))
  } catch (e) { error.value = message(e) }
  finally { busy.value = false }
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="editor-heading" @cancel.prevent="!busy && emit('close')">
    <form @submit.prevent="submit">
      <header><h2 id="editor-heading">{{ current ? '新建版本 · #' + current.offer.id : '录入 Apple Watch 商品' }}</h2>
        <button type="button" :disabled="busy" @click="emit('close')">取消</button>
      </header>
      <fieldset :disabled="busy">
        <div class="pair">
          <label>素材编号<input v-model="doc.sourceRef" :disabled="!!current" maxlength="100" placeholder="可选，保存后固定" /></label>
          <label>最低 watchOS<input v-model.trim="doc.minimumWatchOS" required placeholder="10.0" /></label>
          <label>权益<select v-model="doc.accessType"><option value="FREE">免费</option><option value="PREMIUM">Wristo Premium</option></select></label>
          <label>分类<select v-model="doc.category"><option v-for="(label,key) in categories" :key="key" :value="key">{{ label }}</option></select></label>
        </div>
        <details v-if="!current">
          <summary>{{ linked ? '已关联作品 #' + linked.id : '关联已有作品 · 默认新建' }}</summary>
          <div class="line">
            <label>统一作品 ID<input v-model.trim="workId" inputmode="numeric" placeholder="留空则新建" @input="linked = undefined" /></label>
            <button type="button" :disabled="!workId" @click="linkWork">核对作品</button>
          </div>
          <small v-if="linked">{{ linked.name }} · 创作者 #{{ linked.creatorId }}<template v-if="linked.garminAppId"> · Garmin #{{ linked.garminAppId }}</template></small>
          <small v-else>仅关联同一设计。保存后不能修改关联，Garmin 商品和权益保持原样。</small>
        </details>
        <details v-if="models.length">
          <summary>适配机型 · {{ doc.models.length ? '已选 ' + doc.models.length + ' 款' : '全部' }}</summary>
          <div class="choices">
            <label v-for="item in models" :key="item.id">
              <input v-model="doc.models" type="checkbox" :value="item.id" />{{ item.name }}
              <small v-if="item.maximumWatchOS">最高 watchOS {{ item.maximumWatchOS }}</small>
            </label>
          </div>
        </details>
        <div class="line">
          <Preview v-if="current" :offer="current.offer" />
          <label>原始表盘包 {{ current ? '· 留空沿用现有文件' : '· 必填' }}
            <input type="file" accept=".watchface" :required="!current" @change="pick" />
          </label>
        </div>
        <small>预览图从包内提取，系统会检查文件完整性和小组件依赖。</small>
        <details>
          <summary>主图和图库 · {{ clearGallery ? '恢复原包预览' : pictures.length ? '已选 ' + pictures.length + ' 张' : current?.offer.gallery.length ? '沿用现有图片' : '使用原包预览' }}</summary>
          <div v-if="current && !clearGallery && !pictures.length" class="line">
            <Preview v-for="picture in current.offer.gallery" :key="picture.slot" :offer="current.offer" :picture="picture" />
          </div>
          <label>首张为主图，其余依次进入图库
            <input type="file" accept="image/png,image/jpeg" multiple :disabled="clearGallery" @change="pickGallery" />
          </label>
          <div class="line" v-if="!clearGallery">
            <img v-for="(url,i) in thumbnails" :key="url" :src="url" width="76" height="86"
              style="object-fit:contain" :alt="i === 0 ? '主图' : '图库 ' + i" />
          </div>
          <div class="choices" v-if="current?.offer.gallery.length">
            <label><input v-model="clearGallery" type="checkbox" />清空本版本图库，恢复原包预览</label>
          </div>
          <small>最多 6 张 PNG 或 JPEG，每张不超过 8 MiB。选图后将整体替换，发布后图片可公开查看。</small>
        </details>
        <label>商品语言 · 中文和英文必填
          <select v-model="locale">
            <option v-for="(label,code) in languages" :key="code" :value="code">
              {{ label }} {{ doc.translations[code].name && doc.translations[code].description ? '✓' : '' }}
            </option>
          </select>
        </label>
        <label>商品名称<input v-model="doc.translations[locale].name" maxlength="100" /></label>
        <label>商品介绍<textarea v-model="doc.translations[locale].description" maxlength="2000" rows="4" /></label>
      </fieldset>
      <p v-if="error" role="alert">{{ error }}</p>
      <footer><small>仅保存草稿，已发布版本保持原样。</small>
        <button class="primary" :disabled="busy">{{ busy ? '正在检查…' : '保存草稿' }}</button>
      </footer>
    </form>
  </dialog>
</template>
