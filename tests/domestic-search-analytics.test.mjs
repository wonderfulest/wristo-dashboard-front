import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('domestic search analysis has an authenticated route and separates empty from related-only searches', async () => {
  const [menu, router, api, page] = await Promise.all(['config/menu.ts', 'router/index.ts', 'api/search-analytics.ts', 'views/products/SearchAnalytics.vue']
    .map(file => readFile(new URL('../src/' + file, import.meta.url), 'utf8')))
  assert.match(menu, /国内搜索分析[\s\S]{1,100}\/products\/search-analytics/)
  assert.match(router, /\/products\/search-analytics[\s\S]{1,180}requiresAuth: true/)
  assert.match(api, /\/admin\/catalog-cn\/search-analytics/)
  for (const key of ['WEB', 'WECHAT', 'zeros', 'noDirect', 'clicks', 'buyers', '仅有推荐']) assert.ok(page.includes(key))
})
