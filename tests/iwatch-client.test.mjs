import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

function loadClient(env, token = '') {
  const requests = []
  let intercept
  const store = { token }
  const axios = {
    create(options) {
      const request = async (method, path, body, requestOptions = {}) => {
        const config = intercept({ headers: {} })
        requests.push({ ...options, method, path, body, ...requestOptions, ...config })
        return { data: { code: 0, data: [] } }
      }
      return {
        interceptors: { request: { use(fn) { intercept = fn } } },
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
  vm.runInNewContext(outputText, { exports, localStorage: { getItem: () => null }, FormData,
    require: name => name === 'axios' ? axios : { useUserStore: () => store } })
  return { api: exports, requests, store }
}

test('production defaults all CMS reads to the HTTPS service and current Dashboard token', async () => {
  const { api, requests, store } = loadClient({ PROD: true, DEV: false }, 'signed-in-token')
  await api.getDraft()
  store.token = 'refreshed-token'
  await api.listAssets()
  await api.listPublications()
  assert.equal(requests.length, 3)
  for (const request of requests) assert.equal(request.baseURL, 'https://iwatch-api.wristo.io')
  assert.equal(requests[0].headers.Authorization, 'Bearer signed-in-token')
  assert.equal(requests[1].headers.Authorization, 'Bearer refreshed-token')
})

test('development keeps the local service and explicit service overrides work', () => {
  assert.equal(loadClient({ DEV: true }).api.iwatchBaseURL, 'http://localhost:8092')
  assert.equal(loadClient({ DEV: false, VITE_WRISTO_IWATCH_API_BASE_URL: 'https://custom.example/' }).api.iwatchBaseURL, 'https://custom.example')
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
