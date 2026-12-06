import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = await readFile(new URL('../src/config/menu.ts', import.meta.url), 'utf8')

function getTopMenuKeys() {
  return [...source.matchAll(/^    key: '([^']+)',$/gm)].map((match) => match[1])
}

function getDirectChildKeys(sectionKey) {
  const sectionStart = source.indexOf(`key: '${sectionKey}'`)
  const childrenStart = source.indexOf('children: [', sectionStart)
  const nextSectionStart = source.indexOf("\n  {\n    key: '", childrenStart)
  const sectionSource = source.slice(childrenStart, nextSectionStart === -1 ? undefined : nextSectionStart)

  return [...sectionSource.matchAll(/^      \{ key: '([^']+)'/gm)].map((match) => match[1])
}

test('顶部菜单按业务流程组织', () => {
  assert.deepEqual(getTopMenuKeys(), [
    'home',
    'marketing-growth',
    'content-production',
    'users-transactions',
    'app-operations',
    'iwatch',
    'games',
    'utilities',
    'platform-operations',
  ])
})

test('各业务域使用稳定的二级分组顺序', () => {
  assert.deepEqual(getDirectChildKeys('home'), [
    'dashboard-overview',
    'dashboard-users',
    'dashboard-downloads',
    'dashboard-sales',
    'dashboard-activations',
    'activation-user-detail',
    'dashboard-launch',
    'dashboard-value',
    'diagnostic-reports',
    'tickets',
    'contact-us',
  ])
  assert.deepEqual(getDirectChildKeys('content-production'), [
    'design-management',
    'asset-resources',
    'data-styles',
    'theme-system',
    'build-release',
  ])
  assert.deepEqual(getDirectChildKeys('app-operations'), [
    'app-management',
    'content-operations',
    'garmin-ecosystem',
    'search-operations',
    'app-monitoring',
  ])
  assert.deepEqual(getDirectChildKeys('users-transactions'), [
    'orders-entitlements',
    'user-services',
    'memberships-subscriptions',
    'after-sales-promotions',
    'merchant-settlement',
    'management-settings',
    'profile',
  ])
})

test('产品运营按产品线和公共资源分组', () => {
  assert.deepEqual(getDirectChildKeys('marketing-growth'), [
    'wechat-miniapp',
    'ios-operations',
    'overseas-website',
    'cn-website',
    'studio-operations',
    'shared-resources',
  ])
})
