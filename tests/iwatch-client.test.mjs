import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

function loadClient(env, token = '', binary, fixtures = {}) {
  const requests = []
  let intercept
  const store = { token }
  const axios = {
    create(options) {
      const request = async (method, path, body, requestOptions = {}) => {
        const config = intercept({ headers: {} })
        requests.push({ ...options, method, path, body, ...requestOptions, ...config })
        return { data: requestOptions.responseType === 'blob' && binary ? await binary(path) : { code: 0, data: fixtures.api ? fixtures.api(path) : [] } }
      }
      return {
        interceptors: { response: { use(ok, fail) { Object.assign(fixtures, { ok, fail }) } }, request: { use(fn) { intercept = fn } } },
        get: (path, options) => request('GET', path, undefined, options),
        put: (path, body) => request('PUT', path, body),
        post: (path, body) => request('POST', path, body),
      }
    },
    isAxiosError: () => false,
  }
  const source = readFileSync(new URL('../src/api/iwatch/index.ts', import.meta.url), 'utf8')
    .replaceAll('import.meta.env', JSON.stringify(env))
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } })
  const exports = {}
  vm.runInNewContext(outputText, { exports, fetch: fixtures.fetch, localStorage: { getItem: () => null }, FormData,
    require: name => name === 'axios' ? axios : name === '@/config/axios' ? fixtures : { useUserStore: () => store } })
  return { api: exports, requests, store }
}

test('production defaults all CMS reads to the HTTPS service and current Dashboard token', async () => {
  const { api, requests, store } = loadClient({ PROD: true, DEV: false }, 'signed-in-token')
  await api.getDraft()
  store.token = 'refreshed-token'
  await api.listAssets()
  await api.listPublications()
  assert.equal(requests.length, 3)
  for (const request of requests) assert.equal(request.baseURL, 'https://api.wristo.io')
  assert.equal(requests[0].headers.Authorization, 'Bearer signed-in-token')
  assert.equal(requests[1].headers.Authorization, 'Bearer refreshed-token')
})

test('development keeps the local service and explicit service overrides work', () => {
  assert.equal(loadClient({ DEV: true }).api.iwatchBaseURL, 'http://localhost:8088')
  assert.equal(loadClient({ DEV: false, VITE_WRISTO_API_BASE_URL: 'https://custom.example/' }).api.iwatchBaseURL, 'https://custom.example')
})

test('draft image previews use authenticated binary requests with cancellation', async () => {
  const { api, requests } = loadClient({ DEV: false }, 'admin-token')
  const controller = new AbortController()
  await api.getAssetPreview('asset/id', controller.signal)
  assert.equal(requests[0].path, '/api/admin/iwatch/v1/assets/asset%2Fid')
  assert.equal(requests[0].headers.Authorization, 'Bearer admin-token')
  assert.equal(requests[0].responseType, 'blob')
  assert.equal(requests[0].signal, controller.signal)
})

test('thumbnails deduplicate in flight, reuse blobs and isolate changed sessions', async () => {
  const blob = new Blob(['image'])
  const { api, requests, store } = loadClient({ DEV: true }, 'first-user', async () => blob)
  const results = await Promise.all([api.getAssetThumbnail('image'), api.getAssetThumbnail('image')])
  assert.equal(results[0], blob); assert.equal(results[1], blob); assert.equal(requests.length, 1)
  await api.getAssetThumbnail('image'); assert.equal(requests.length, 1)
  store.token = 'second-user'
  await api.getAssetThumbnail('image'); assert.equal(requests.length, 2)
  assert.match(requests[1].path, /image\/thumbnail$/)
})
test('failed thumbnails can retry and memory cache evicts older large images', async () => {
  let fail = true
  const blob = new Blob([new Uint8Array(9 * 1024 * 1024)])
  const { api, requests } = loadClient({ DEV: true }, 'user', async () => {
    if (fail) { fail = false; throw new Error('network error') }
    return blob
  })
  await assert.rejects(api.getAssetThumbnail('one'))
  await api.getAssetThumbnail('one'); await api.getAssetThumbnail('two'); await api.getAssetThumbnail('one')
  assert.equal(requests.length, 4)
})


test('list URLs bypass API bytes and never send admin authorization to CDN', async () => {
  const calls = []; const blob = new Blob(['cdn-image'])
  const { api, requests } = loadClient({ DEV: false }, 'private-admin-token', undefined, {
    api: () => [{ id: 'image', url: 'https://cdn.example/image?Signature=abc' }],
    fetch: async (url, options) => { calls.push({ url, options }); return { ok: true, blob: async () => blob } },
  })
  await api.listAssets()
  assert.equal(await api.getAssetPreview('image'), blob)
  assert.equal(requests.length, 1)
  assert.equal(calls[0].url, 'https://cdn.example/image?Signature=abc')
  assert.equal(calls[0].options.credentials, 'omit')
  assert.equal(calls[0].options.headers, undefined)
  assert.equal(calls[0].options.referrerPolicy, 'no-referrer')
})

test('expired direct URLs refresh once through authenticated link endpoint', async () => {
  const urls = []; const blob = new Blob(['refreshed'])
  const { api, requests } = loadClient({ DEV: false }, 'admin', undefined, {
    api: path => path.endsWith('/link') ? { url: 'https://cdn.example/fresh' } : [{ id: 'image', url: 'https://cdn.example/expired' }],
    fetch: async url => { urls.push(url); return url.endsWith('expired') ? { ok: false, status: 403 } : { ok: true, blob: async () => blob } },
  })
  await api.listAssets(); assert.equal(await api.getAssetPreview('image'), blob)
  assert.deepEqual(urls, ['https://cdn.example/expired', 'https://cdn.example/fresh'])
  assert.equal(requests.length, 2)
  assert.equal(requests[1].path, '/api/admin/iwatch/v1/assets/image/link')
  assert.equal(requests[1].headers.Authorization, 'Bearer admin')
})


test('Studio handoff carries explicit rights consent and never publishes the full catalog', async () => {
  const { api, requests } = loadClient({ DEV: true }, 'admin-token')
  await api.approveReview('ticket', 4, 'Physical test report', true)
  await api.approveReview('other', 5, 'Device only')
  assert.equal(requests.length, 2)
  assert.equal(requests[0].path, '/api/admin/iwatch/v1/reviews/ticket/approve')
  assert.equal(requests[0].body.rightsConfirmed, true)
  assert.ok(!requests[1].body.rightsConfirmed)
})

test('private review management uses admin auth and binds approval to the current revision', async () => {
  const { api, requests } = loadClient({ DEV: true }, 'admin-token')
  await api.createReview(12, 'draft-design', 81)
  await api.approveReview('review-id', 13, 'Series 9 verified')
  await api.revokeReview('review-id')
  assert.equal(requests[0].path, '/api/admin/iwatch/v1/reviews')
  assert.equal(requests[0].body.revision, 12)
  assert.equal(requests[0].body.designID, 'draft-design')
  assert.equal(requests[0].body.reviewerId, 81)
  assert.equal(requests[1].path, '/api/admin/iwatch/v1/reviews/review-id/approve')
  assert.equal(requests[1].body.revision, 13)
  assert.equal(requests[2].path, '/api/admin/iwatch/v1/reviews/review-id/revoke')
  for (const request of requests) assert.equal(request.headers.Authorization, 'Bearer admin-token')
})

 test('thumbnail does not use full-size CDN links', async () => {
  const blob = new Blob(['thumbnail'])
  const { api, requests } = loadClient({ DEV: true }, 'admin', async () => blob, {
    api: () => [{ id: 'image', url: 'https://cdn.example/original.png' }],
    fetch: () => { throw new Error('Must not fetch original') },
  })
  await api.listAssets()
  assert.equal(await api.getAssetThumbnail('image'), blob)
  assert.equal(requests.at(-1).path, '/api/admin/iwatch/v1/assets/image/thumbnail')
})

test('phone review links keep the token in an absolute URL even with a relative Dashboard proxy', () => {
  for (const proxy of ['/api', '/api/', '/']) {
    const { api } = loadClient({ DEV: false, VITE_WRISTO_API_BASE_URL: proxy })
    assert.equal(api.iwatchBaseURL, '')
    assert.equal(api.reviewLink('abc-_123'), 'https://api.wristo.io/iwatch/review#token=abc-_123')
  }
  const { api } = loadClient({ DEV: true, VITE_WRISTO_API_BASE_URL: 'http://192.168.1.10:8088/api/' })
  assert.equal(api.reviewLink('abc'), 'http://192.168.1.10:8088/iwatch/review#token=abc')
})

test('review history, screenshots and creator selection stay behind admin authentication', async () => {
  const { api, requests } = loadClient({ DEV: true }, 'admin-token', async () => new Blob(['test'], {type:'image/jpeg'}))
  await api.reviewHistory('a')
  await api.reviewScreenshot('report-id')
  await api.pendingSubmissions()
  await api.selectSubmission('submission-id', 14, 'photos')
  assert.equal(requests[0].params.designID, 'a')
  assert.equal(requests[1].path, '/api/admin/iwatch/v1/reports/report-id/screenshot')
  assert.equal(requests[3].body.revision, 14)
  for (const req of requests) {
    assert.ok(req.path.startsWith('/api/admin/iwatch/v1/'))
    assert.equal(req.headers.Authorization, 'Bearer admin-token')
  }
})

test('Apple Watch renews expired sessions without treating permission errors or old requests as logout', async () => {
  let redirects = 0
  const hooks = { outdated: config => config.stale, expireSession: () => redirects++ }
  loadClient({ DEV: true }, 'current', null, hooks)
  hooks.ok({ config: {}, data: { code: 3012 } })
  hooks.ok({ config: {}, data: { code: 401 } })
  for (const [status, stale] of [[401,false],[401,true],[403,false]]) {
    await assert.rejects(hooks.fail(Object.assign(new Error(), { config: { stale }, response: { status } })))
  }
  assert.equal(redirects, 3)
})

test('shared review explicitly requests QR access without assigning an account', async () => {
  const { api, requests } = loadClient({ DEV: true }, 'admin-token')
  await api.createSharedReview(4, '100000')
  assert.deepEqual({...requests[0].body}, {revision:4,designID:'100000',shared:true})
  assert.equal(api.reviewQrLink('a'.repeat(43)), 'wristo-review://open#token=' + 'a'.repeat(43))
})
