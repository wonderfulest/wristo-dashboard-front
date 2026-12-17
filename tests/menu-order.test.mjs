import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
const transpile = (source) =>
  ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } })
    .outputText
const menu = await import(
  `data:text/javascript;base64,${Buffer.from(transpile(fs.readFileSync(new URL('../src/config/menu.ts', import.meta.url), 'utf8'))).toString('base64')}`
)

test('导航分区与业务顺序稳定', () => {
  assert.deepEqual(
    menu.navigationSections.map((s) => s.start),
    ['home', 'app-operations', 'marketing-growth', 'iwatch', 'system'],
  )
  assert.deepEqual(
    menu.topMenus.map((g) => g.key),
    [
      'home',
      'tasks',
      'analytics',
      'app-operations',
      'content-production',
      'user-center',
      'users-transactions',
      'merchants',
      'marketing-growth',
      'channels',
      'credits-ai',
      'service',
      'iwatch',
      'games',
      'utilities',
      'system',
      'platform-operations',
    ],
  )
})
test('全部入口唯一且可以按地址反查', () => {
  assert.equal(new Set(menu.menuPages.map(page => page.path)).size, menu.menuPages.length)
  assert.equal(new Set(menu.menuPages.map(page => page.key)).size, menu.menuPages.length)
  assert.deepEqual(menu.searchPages('设备分类推荐').map(page => page.path), ['/website/device-picks'])
  for (const page of menu.menuPages) {
    assert.ok(page.context.startsWith(menu.resolveActiveTopMenu(page.path).title), page.path)
    assert.ok(menu.searchPages(page.path).some((item) => item.key === page.key))
  }
})
test('搜索支持分组、路径、大小写和多个关键词', () => {
  assert.deepEqual(
    menu.searchPages('积分 ai 生成规则').map((p) => p.path),
    ['/ops/watchface-rules'],
  )
  assert.equal(menu.searchPages('营销中心 邮件').length, 3)
  assert.equal(menu.searchPages('无此页面').length, 0)
})
