import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const exports = {}
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/views/iwatch/imageSizing.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports })
const { cropRect } = exports
for (const [width, height] of [[1200,1500], [2000,1000], [1000,3000], [200,200]]) {
  test(`crop remains 4:5 and inside ${width}×${height} at every zoom and position`, () => {
    for (const zoom of [1,2,4]) for (const x of [0,50,100]) for (const y of [0,50,100]) {
      const r = cropRect(width,height,zoom,x,y)
      assert.equal(r.width / r.height, 0.8)
      assert.ok(r.x >= 0 && r.y >= 0 && r.x+r.width <= width && r.y+r.height <= height)
    }
  })
}
test('standard image keeps complete framing', () => {
  assert.equal(JSON.stringify(cropRect(1200,1500)), JSON.stringify({ x:0,y:0,width:1200,height:1500 }))
})
