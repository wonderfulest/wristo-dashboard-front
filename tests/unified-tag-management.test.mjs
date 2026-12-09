import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../src/views/website/Categories.vue',import.meta.url),'utf8')
test('one flat management list replaces the independent category and dictionary tabs',()=>{
 assert.doesNotMatch(source, /el-tab-pane|createCategory|fetchCategoryPage|moveCategoryOrder/)
 assert.match(source,/fetchProductTagPage/)
 assert.match(source,/displayEnabled/)
 assert.match(source,/全部关联数/)
})
test('one editor submits names and preserved display configuration with explicit merge choice',()=>{
 assert.match(source,/displayConfig: displayPayload\(\)/)
 assert.match(source,/displayConfigSource: mergeDisplaySource.value/)
 assert.match(source,/heroId: display.value.heroId \?\? null/)
 assert.match(source,/bannerId: display.value.bannerId \?\? null/)
 assert.match(source,/path: "\/products", query: \{ tagId:/)
})
