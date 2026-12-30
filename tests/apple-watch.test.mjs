import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')
const js = code => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(code, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText).toString('base64')
const types = js(source('types/appleWatch.ts'))
const ops = await import(js(source('views/apple-watch/operations.ts').replaceAll('../../types/appleWatch', types)))
const batch = await import(js(source('views/apple-watch/batch.ts').replace("'./operations'",
  "'" + js(source('views/apple-watch/operations.ts').replaceAll('../../types/appleWatch', types)) + "'")))

test('account rates never infer a zero rate or a conversion without an eligible cohort', () => {
  assert.equal(ops.percent(0, 0), '—')
  assert.equal(ops.percent(-1, 5), '—')
  assert.equal(ops.percent(6, 5), '—')
  assert.equal(ops.percent(0, 12), '0%')
  assert.equal(ops.percent(1, 3), '33.3%')
  assert.equal(ops.percent(2, 2), '100%')
})

test('gallery accepts six ordered PNG/JPEG files, or an explicit reset to the built-in preview', () => {
  const png = { type: 'image/png', size: 8 * 1024 ** 2 }
  ops.validateGallery([])
  ops.validateGallery([png, { ...png, type: 'image/jpeg' }])
  ops.validateGallery(Array(6).fill(png))
  assert.throws(() => ops.validateGallery(Array(7).fill(png)))
  assert.throws(() => ops.validateGallery([{ ...png, type: 'image/svg+xml' }]))
  assert.throws(() => ops.validateGallery([{ ...png, size: png.size + 1 }]))
  assert.throws(() => ops.validateGallery([{ ...png, size: 0 }]))
})

test('batch only accepts verified local files and never overwrites a previous import', async () => {
  const file = new File(['abc'], 'test.watchface')
  const sha256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  const metadata = { ...ops.draftOf(), sourceRef: 'astra:1' }
  for (const language of ['en','zh-Hans']) metadata.translations[language] = { name: '测试', description: '说明' }
  const item = { file: 'test.watchface', sha256, bytes: file.size, metadata }
  const make = (items = [item]) => JSON.stringify({ schema: 'wristo.apple.drafts.v1', mode: 'DRAFT', items })
  assert.equal((await batch.prepareBatch(make(), [file], []))[0].state, 'ready')
  const old = [{ sourceRef: metadata.sourceRef, sha256 }]
  assert.equal((await batch.prepareBatch(make(), [file], old))[0].state, 'exists')
  await assert.rejects(batch.prepareBatch(make(), [file], [{ ...old[0], sha256: 'changed' }]))
  await assert.rejects(batch.prepareBatch(make(), [new File(['xyz'], file.name)], []))
  await assert.rejects(batch.prepareBatch(make([item,item]), [file], []))
  await assert.rejects(batch.prepareBatch(make([{...item,metadata:{...metadata,offerId:1}}]), [file], []))
  await assert.rejects(batch.prepareBatch(make().replace('DRAFT','PUBLISH'), [file], []))
})

test('only the enabled menu selects the unified Apple Watch tools', async () => {
  const config = source('config/menu.ts')
  const menu = await import(js(config))
  const on = await import(js(config.replace('import.meta.env?.VITE_WRISTO_APPLE_CATALOG', "'true'")))
  const group = m => m.topMenus.find(item => item.key === 'iwatch')
  assert.equal(group(menu).children[0].path, '/iwatch/overview')
  assert.deepEqual(group(on).children.map(it => it.path), ['/apple-watch/catalog','/apple-watch/home','/apple-watch/insights'])
  assert.equal(on.resolveActiveTopMenu('/apple-watch/home').key, 'iwatch')
})

test('only the enabled router registers Apple operations and all three pages require authentication', async () => {
  const loadRouter = async enabled => {
    const router = source('router/index.ts')
      .replace('createRouter, createWebHistory', 'createRouter, createMemoryHistory as createWebHistory')
      .replace("'vue-router'", JSON.stringify(import.meta.resolve('vue-router')))
      .replace("'@/store/user'", JSON.stringify(js('export const useUserStore = () => ({})')))
      .replace("'@/utils/ssoRedirect'", JSON.stringify(js('export const redirectToSsoLogin = () => {}')))
      .replace("'@/config/menu'", JSON.stringify(js('export const appleCatalogEnabled = ' + enabled)))
    return (await import(js(router))).default
  }
  const off = await loadRouter(false)
  const on = await loadRouter(true)
  assert.equal(off.hasRoute('AppleWatchOperations'), false)
  assert.equal(on.getRoutes().length, off.getRoutes().length + 1)
  for (const section of ['catalog', 'home', 'insights']) {
    const route = on.resolve('/apple-watch/' + section)
    assert.equal(route.name, 'AppleWatchOperations')
    assert.equal(route.meta.requiresAuth, true)
  }
  for (const router of [off, on]) {
    assert.equal(router.resolve('/iwatch/overview').name, 'IwatchOverview')
    assert.equal(router.resolve('/dashboard/tasks').name, 'TaskCenter')
  }
})
test('draft requires the original, bilingual copy and a supported access tier', () => {
  const doc = ops.draftOf()
  const file = { name: 'x.watchface', size: 1 }
  assert.throws(() => ops.validateDraft(doc))
  assert.throws(() => ops.validateDraft(doc, file))
  for (const lang of ['en','zh-Hans']) doc.translations[lang] = { name: ' Sunrise ', description: ' Light ' }
  assert.equal(ops.validateDraft(doc,file).translations.en.name,'Sunrise')
  assert.throws(() => ops.validateDraft(doc,{ ...file, size: 51 * 1024 ** 2 }))
  assert.throws(() => ops.validateDraft({ ...doc, accessType: 'PAID' }, file))
  const edit = ops.draftOf({ offer: { ...doc, id: 8 }, revision: 9, sourceRef: 'astra:12' })
  edit.translations.en.name = 'Sunset'
  assert.equal(doc.translations.en.name,' Sunrise ')
  assert.equal(ops.validateDraft(edit).revision,9)
})
test('only a reviewed latest version can publish and only prior releases can be restored', () => {
  const row = { latestVersion: 3, offer: { version: 3 }, publishedVersion: 2, state: 'DRAFT' }
  assert.deepEqual(ops.available(row), ['SUBMIT'])
  assert.deepEqual(ops.available({...row, state: 'REVIEWING'}), ['APPROVE','REJECT'])
  assert.deepEqual(ops.available({...row, state: 'APPROVED'}), ['PUBLISH'])
  row.offer.version = 2
  assert.deepEqual(ops.available(row), [])
  row.state = 'RELEASED'
  assert.deepEqual(ops.available(row), ['UNLIST'])
  row.offer.version = 1
  assert.deepEqual(ops.available(row), ['RESTORE'])
})
test('homepage editing is ordered, independent of history and rejects stale offers', () => {
  const before = { revision: 3, banners: [2,4], recommendations: [1] }
  const next = ops.layoutOf(before)
  ops.move(next.banners, 1, -1)
  assert.deepEqual(before.banners, [2,4])
  assert.deepEqual(next.banners,[4,2])
  assert.equal(ops.validLayout(next,[1,2,4]), true)
  assert.equal(ops.validLayout(next,[2,4]), false)
  next.banners.push(4)
  assert.equal(ops.validLayout(next,[1,2,4]), false)
})
