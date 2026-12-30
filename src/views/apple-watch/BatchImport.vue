<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useUserStore } from '@/store/user'
import type { Edition } from '@/types/appleWatch'
import { appleWatch } from '@/api/appleWatch'
import { message } from './operations'
import { prepareBatch, type Job } from './batch'

const props = defineProps<{ offers: Edition[] }>()
const emit = defineEmits<{ close: [changed: boolean] }>()
const dialog = ref<HTMLDialogElement>()
const manifest = ref<File>()
const files = ref<File[]>([])
const jobs = ref<Job[]>([])
const error = ref('')
const busy = ref(false)
const user = useUserStore()
const owner = user.token
let active = true
const ready = computed(() => jobs.value.filter(job => job.state === 'ready'))
const saved = computed(() => jobs.value.filter(job => job.state === 'saved').length)
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => { active = false })
function close() {
  if (!busy.value) emit('close', saved.value > 0)
}
function select(event: Event, directory: boolean) {
  const selection = Array.from((event.target as HTMLInputElement).files || [])
  jobs.value = []
  error.value = ''
  if (directory) files.value = selection.filter(f => /\.watchface$/i.test(f.name))
  else manifest.value = selection[0]
}
async function run() {
  if (busy.value || !manifest.value || !files.value.length) return
  busy.value = true
  error.value = ''
  try {
    if (!jobs.value.length) {
      if (manifest.value.size > 5 * 1024 ** 2) throw new Error('清单文件过大')
      jobs.value = await prepareBatch(await manifest.value.text(),files.value,props.offers)
      return
    }
    for (const job of ready.value) {
      if (!active || owner !== user.token) break
      const result = await appleWatch.save(job.doc,job.file)
      if (result.sha256 !== job.digest || result.state !== 'DRAFT') throw new Error('服务端返回结果不符，请刷新后核对')
      job.state = 'saved'
    }
  } catch (e) { error.value = message(e) }
  finally { busy.value = false }
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="batch-title" @cancel.prevent="close">
    <header><h2 id="batch-title">批量录入草稿</h2><button :disabled="busy" @click="close">关闭</button></header>
    <p>先在本机校验全部原包。确认后仅上传清单中匹配的文件，已有素材会跳过。</p>
    <label>草稿清单<input type="file" accept=".json" :disabled="busy || saved > 0" @change="select($event,false)" /></label>
    <label>原包目录<input type="file" webkitdirectory multiple :disabled="busy || saved > 0" @change="select($event,true)" /></label>
    <template v-if="jobs.length">
      <p class="inset" role="status">{{ ready.length }} 款待录入 · {{ saved }} 款已保存 · {{ jobs.length - ready.length - saved }} 款已存在</p>
      <details><summary>核对录入清单</summary>
        <p v-for="job in jobs" :key="job.digest">{{ job.doc.sourceRef }} · {{ job.doc.translations['zh-Hans'].name }} · {{ job.doc.accessType }} · {{ job.state === 'ready' ? '待录入' : '已在库' }}</p>
      </details>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
    <footer>
      <button v-if="!jobs.length || ready.length" class="primary" :disabled="busy || !manifest || !files.length" @click="run">
        {{ busy ? '处理中…' : jobs.length ? '确认录入草稿' : '本地校验' }}
      </button>
      <button v-else class="primary" @click="close">完成</button>
    </footer>
  </dialog>
</template>
