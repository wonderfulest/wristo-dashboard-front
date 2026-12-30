<script setup lang="ts">
import { computed, ref } from 'vue'
import { appleWatch } from '@/api/appleWatch'
import type { Overview } from '@/types/appleWatch'
import { message } from './operations'

const props = defineProps<{ data: Overview }>()
const emit = defineEmits<{ changed: [info: string] }>()
const operation = computed(() => props.data.visible ? '关闭 Apple Watch 入口' : '开放 Apple Watch 入口')
const dialog = ref<HTMLDialogElement>()
const busy = ref(false)
const note = ref('')
const error = ref('')

function open() {
  note.value = ''
  error.value = ''
  dialog.value?.showModal()
}

async function change() {
  if (busy.value || !note.value.trim()) return
  busy.value = true
  try {
    await appleWatch.visibility(props.data.visibilityHistory[0]?.revision ?? 0, !props.data.visible, note.value.trim())
    dialog.value?.close()
    emit('changed', '已' + operation.value)
  } catch (e) { error.value = message(e) }
  finally { busy.value = false }
}
</script>

<template>
  <article class="panel">
    <header>
      <div>
        <h2>客户端入口 · {{ data.visible ? '已开放' : '已关闭' }}</h2>
        <small>上架商品和发布首页不会自动开放入口。仅影响支持 Apple Watch 的客户端。</small>
      </div>
      <button :class="{ danger: data.visible }" :disabled="busy || !data.visible && !data.published.length" @click="open">
        {{ operation }}
      </button>
    </header>
    <details v-if="data.visibilityHistory.length">
      <summary>最近变更</summary>
      <p v-for="change in data.visibilityHistory" :key="change.revision">
        <small>{{ change.createdAt }} · 操作人 #{{ change.actorId }}</small><br />
        {{ change.visible ? '开放' : '关闭' }} · {{ change.note }}
      </p>
    </details>
    <dialog ref="dialog" aria-labelledby="visibility-heading" @cancel.prevent="!busy && dialog?.close()">
      <form @submit.prevent="change">
        <h2 id="visibility-heading">{{ operation }}</h2>
        <p v-if="data.visible">立即停止新下载，作废未使用的下载许可。已上架的内容和已有会员权益保留。</p>
        <p v-else>确认已完成设备和交付验收。当前 {{ data.published.length }} 款在架商品将向支持 Apple Watch 的客户端开放。</p>
        <label>变更原因<textarea v-model="note" maxlength="500" required rows="3" :disabled="busy" /></label>
        <p v-if="error" role="alert">{{ error }}</p>
        <footer>
          <button type="button" :disabled="busy" @click="dialog?.close()">取消</button>
          <button :class="data.visible ? 'danger' : 'primary'" :disabled="busy || !note.trim()">确认{{ operation }}</button>
        </footer>
      </form>
    </dialog>
  </article>
</template>
