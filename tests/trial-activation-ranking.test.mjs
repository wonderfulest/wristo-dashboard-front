import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const readSource = (path) => readFile(new URL(path, root), 'utf8')

test('activation analytics owns the ranking and links accounts to details', async () => {
  const [trials, view, api] = await Promise.all([
    readSource('src/views/orders/OrdersTrials.vue'),
    readSource('src/views/dashboard/ActivationAnalytics.vue'),
    readSource('src/api/trial.ts'),
  ])

  assert.doesNotMatch(trials, /激活账号排行|getTrialActivationEmailRanking/)
  assert.match(view, /激活账号排行[\s\S]*?activationDetailRoute\(row.email\)/)
  assert.match(view, /\[10, 20, 50, 100\]/)
  assert.match(view, /getTrialActivationEmailRanking/)
  assert.match(api, /\/admin\/trials\/activation-email-ranking/)
  assert.match(api, /activatedAppCount:\s*number/)
})
