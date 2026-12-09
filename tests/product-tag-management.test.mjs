import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const source=readFileSync(new URL('../src/views/products/Products.vue',import.meta.url),'utf8')
test('product bulk operations and editor use tag IDs and preserve historical disabled selections',()=>{
 assert.match(source,/addProductTag\(row.appId/)
 assert.match(source,/deleteProductTag\(row.appId/)
 assert.match(source,/updateProductTags/)
 assert.doesNotMatch(source,/updateProductCategories|manageCategoryForAllProducts/)
 assert.match(source,/row.tags \|\| \[\]/)
 assert.match(source,/tag.status !== 1 && !selectedCategoryIds.includes\(tag.id\)/)
 assert.match(source,/tagId: selectedCategoryId.value/)
})
