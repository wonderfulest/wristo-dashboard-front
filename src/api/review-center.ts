import { fetchDesignReviewPage } from '@/api/design-review'
import { getApplications } from '@/api/promoter-applications'
import { socialRewardsApi } from '@/api/socialRewards'
import { getManualTasks } from '@/api/manualPointsTasks'
import { loadReviewCounts, requireCount } from '@/components/dashboard/reviewCenter.mjs'

export function fetchReviewCounts() {
  return loadReviewCounts({
    designs: async () => requireCount(await fetchDesignReviewPage({ pageNum: 1, pageSize: 1, designStatus: 'submitted' }), 'total'),
    promoterApplications: async () => requireCount(await getApplications(1, 1, 'pending'), 'total'),
    social: async () => requireCount(await socialRewardsApi.list(1, 'PENDING'), 'total'),
    manualTasks: async () => requireCount(await getManualTasks(1, 'PENDING'), 'total'),
  })
}
