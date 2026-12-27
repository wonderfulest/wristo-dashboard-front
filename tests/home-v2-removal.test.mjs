import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'

const source = fs.readFileSync(new URL('../src/views/website/DailyHomeCenter.vue', import.meta.url), 'utf8')
const code = ts.transpileModule(source.slice(source.indexOf('async function save('), source.indexOf('onMounted(async')), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText

for (const fail of [false, true]) {
  test(fail ? 'failed draft write keeps the pool intact' : 'removal survives reload and preserves other pools', async () => {
    assert.match(source, /@confirm="save\(false, 0, row\)"/)
    const entries = [{ pool: 'A', appId: 1 }, { pool: 'B', appId: 1 }, { pool: 'A', appId: 2 }]
    const cfg = { value: { entries } }
    let stored = structuredClone(cfg.value)
    let writes = 0
    const context = {
      cfg, revision: { value: 3 }, endpoint: '/draft', body: () => ({ ...cfg.value }),
      run: fn => fn(), data: value => value, ElMessage: { success() {} },
      load: async () => { cfg.value = structuredClone(stored) },
      instance: {
        async put(url, payload, { params }) {
          writes++
          assert.deepEqual(params, { revision: 3, publish: false, restore: 0 })
          assert.deepEqual(cfg.value.entries, entries)
          if (fail) throw Error('offline')
          stored = structuredClone(payload)
          return 4
        },
      },
    }
    const save = new Function(...Object.keys(context), code + '\nreturn save')(...Object.values(context))
    const result = save(false, 0, { ...entries[0] })
    if (fail) await assert.rejects(result, /offline/)
    else await result
    assert.equal(writes, 1)
    assert.deepEqual(cfg.value.entries, fail ? entries : entries.slice(1))
    assert.deepEqual(stored.entries, cfg.value.entries)
  })
}
