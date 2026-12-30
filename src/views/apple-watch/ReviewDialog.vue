<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { appleWatch } from '@/api/appleWatch'
import { actions, categories, kinds, states, type Action, type History } from '@/types/appleWatch'
import { available, message, nameOf } from './operations'
import Preview from './Preview.vue'

const props = defineProps<{ history: History }>()
const emit = defineEmits<{ close: []; changed: [label: string] }>()
const selection = ref(0)
const current = computed(() => props.history.versions[selection.value])
const dialog = ref<HTMLDialogElement>()
const action = ref<Action>()
const verified = ref(false)
const note = ref('')
const busy = ref(false)
const error = ref('')
const hints: Record<Action, string> = {
  SUBMIT: '核对预览、权益、最低系统版本和商品语言后，进入审核队列。',
  APPROVE: '使用配对真机验证这个版本的原包和全部小组件，记录机型、系统版本和结果。',
  REJECT: '填写驳回原因。修改后需保存新版本并再次送审。',
  PUBLISH: '该版本将成为 Apple Watch 当前商品，替换旧版本并作废待使用的下载许可。',
  UNLIST: '商品将从 Apple Watch 列表、推荐和横幅中隐藏，停止新的下载。',
  RESTORE: '恢复选中的历史版本及其权益设置，替换当前版本并作废待使用的下载许可。',
}

onMounted(() => dialog.value?.showModal())
function choose(value?: Action) {
  verified.value = false
  note.value = ''
  error.value = ''
  action.value = value
}
async function download() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const row = current.value
    const file = await appleWatch.asset(row.offer, 'package')
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    if (file.size !== row.bytes || Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2,'0')).join('') !== row.sha256)
      throw new Error('原包校验失败')
    if (!dialog.value?.open) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'Wristo-' + row.offer.id + '-v' + row.offer.version + '.watchface'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  } catch (e) { error.value = message(e) }
  finally { busy.value = false }
}
async function apply() {
  if (!action.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await appleWatch.action(current.value, action.value, note.value.trim(), verified.value)
    emit('changed', actions[action.value] + '成功')
  } catch (e) { error.value = message(e) }
  finally { busy.value = false }
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="review-heading" @cancel.prevent="!busy && emit('close')">
    <header><h2 id="review-heading">版本与审核 · #{{ current.offer.id }}</h2>
      <button :disabled="busy" @click="emit('close')">关闭</button>
    </header>
    <label>查看版本
      <select v-model="selection" :disabled="busy" @change="choose()">
        <option v-for="(row,i) in history.versions" :key="row.offer.version" :value="i">
          v{{ row.offer.version }} · {{ row.publishedVersion === row.offer.version ? '当前上架' : states[row.state] }} · {{ row.createdAt }}
        </option>
      </select>
    </label>
    <div class="line feature">
      <Preview :offer="current.offer" />
      <div><h3>{{ nameOf(current) }}</h3>
        <p>{{ categories[current.offer.category] }} · {{ kinds[current.offer.faceType] }} · {{ current.offer.accessType === 'FREE' ? '免费' : 'Wristo Premium' }}</p>
        <p>watchOS {{ current.offer.minimumWatchOS }}+ · {{ current.offer.models.length ? '型号 ID ' + current.offer.models.join('、') : '全部机型' }}</p>
        <small>{{ current.offer.widgets.join('、') || '无需 Wristo 小组件' }}</small>
      </div>
    </div>
    <details><summary>核对商品资料和原包</summary>
      <p>作品 #{{ current.offer.workId }} · {{ current.offer.faceFamily }}</p>
      <div v-if="current.offer.gallery.length" class="line">
        <div v-for="picture in current.offer.gallery" :key="picture.slot">
          <Preview :offer="current.offer" :picture="picture" /><br />
          <small>{{ picture.slot === 0 ? '主图' : '图库 ' + picture.slot }}</small>
        </div>
      </div>
      <small v-else>主图使用原包预览</small>
      <p v-for="(copy,lang) in current.offer.translations" :key="lang"><b>{{ lang }} · {{ copy.name }}</b><br />{{ copy.description }}</p>
      <small>素材编号 {{ current.sourceRef || '未填写' }} · {{ current.bytes }} B · SHA-256 {{ current.sha256 }}</small>
    </details>
    <div class="line">
      <button :disabled="busy" @click="download">下载验收原包</button>
      <button v-for="op in available(current)" :key="op" :disabled="busy" :class="['REJECT','UNLIST'].includes(op) ? 'danger' : 'primary'"
        @click="choose(op)">{{ actions[op] }}</button>
    </div>
    <form v-if="action" class="inset" @submit.prevent="apply">
      <b>{{ actions[action] }} · v{{ current.offer.version }}</b>
      <p>{{ hints[action] }}</p>
      <label v-if="action === 'APPROVE'" class="line"><input v-model="verified" type="checkbox" required />我已完成配对真机验证并核对素材使用权</label>
      <label>操作记录<textarea v-model.trim="note" maxlength="500" rows="3" :required="['APPROVE','REJECT'].includes(action)" /></label>
      <footer><button type="button" :disabled="busy" @click="choose()">取消</button>
        <button class="primary" :disabled="busy || (action === 'APPROVE' && !verified) || (['APPROVE','REJECT'].includes(action) && !note.trim())">确认{{ actions[action] }}</button>
      </footer>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
    <details><summary>操作历史 · {{ history.audit.length }}</summary>
      <p v-for="(log,i) in history.audit" :key="i"><small>{{ log.createdAt }} · 操作人 #{{ log.actorId }}</small><br />
        v{{ log.version }} · {{ log.operation === 'DRAFT' ? '保存草稿' : actions[log.operation] }} {{ log.note }}</p>
    </details>
  </dialog>
</template>
