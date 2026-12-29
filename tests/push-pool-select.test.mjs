import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
import { ref, reactive, watch, nextTick, effectScope } from 'vue'

const source = fs.readFileSync(new URL('../src/components/ops/PushPoolSelect.vue', import.meta.url), 'utf8')
  .match(/<script setup lang="ts">([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '')
const code = ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText

for (const channel of ['ios', 'wechat']) {
  test(channel + ' ignores stale pool responses and clears an ineligible saved selection', async () => {
    const scope = effectScope()
    const props = reactive({day: '2026-12-29', channel})
    const appId = ref(42)
    const requests = []
    const load = (day, platform) => new Promise(resolve => requests.push({day, platform, resolve}))
    const setup = new Function('ref','watch','defineProps','defineModel','defineEmits','getPushPool',
      code + '\nreturn {items,error}')
    const state = scope.run(() => setup(ref,watch,() => props,() => appId,() => () => {},load))
    props.day = '2026-12-30'
    await nextTick()
    assert.equal(requests[1].platform, channel)
    assert.equal(requests[1].day, props.day)
    requests[1].resolve({code:0,data:[{appId:7,name:'Seven'}]})
    requests[0].resolve({code:0,data:[{appId:42,name:'Old'}]})
    await nextTick()
    assert.deepEqual(state.items.value.map(item => item.appId), [7])
    assert.equal(appId.value, undefined)
    assert.match(state.error.value,/重新选择/)
    scope.stop()
  })
}
