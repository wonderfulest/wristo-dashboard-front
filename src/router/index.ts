import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/store/user'
import { redirectToSsoLogin } from '@/utils/ssoRedirect'
import { appleCatalogEnabled } from '@/config/menu'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    ...(appleCatalogEnabled ? [{
      path: '/apple-watch/:section(catalog|home|insights)', name: 'AppleWatchOperations',
      component: () => import('@/views/apple-watch/Operations.vue'), meta: { requiresAuth: true },
    }] : []),
    { path: '/dashboard/tasks', name: 'TaskCenter', component: () => import('@/views/dashboard/TaskCenter.vue'), meta: { requiresAuth: true } },
    { path: '/iwatch/overview', name: 'IwatchOverview', component: () => import('@/views/iwatch/Overview.vue'), meta: { requiresAuth: true } },
    { path: "/iwatch/reviews", name: "IwatchReviews", component: () => import("@/views/iwatch/ReviewQueue.vue"), meta: { requiresAuth: true } },
    { path: '/iwatch/content', name: 'IwatchContent', component: () => import('@/views/iwatch/Content.vue'), meta: { requiresAuth: true } },
    { path: "/looks/reports", name: "LooksReports", component: () => import("@/views/looks/LooksReports.vue"), meta: { requiresAuth: true } },
    { path: "/looks/reviews", name: "LooksReviews", component: () => import("@/views/looks/LooksReviews.vue"), meta: { requiresAuth: true } },
    { path: '/website/games', redirect: '/games/manage' },
    { path: '/games', redirect: '/games/overview' },
    { path: '/games/overview', name: 'GamesOverview', component: () => import('@/views/games/GameOverview.vue'), meta: { requiresAuth: true } },
    { path: '/games/manage', name: 'GamesAdmin', component: () => import('@/views/website/Games.vue'), meta: { requiresAuth: true } },
    { path: '/games/:gameKey', name: 'GameOperations', component: () => import('@/views/games/GameDetail.vue'), meta: { requiresAuth: true } },

    { path: '/utilities', redirect: '/utilities/overview' },
    { path: '/utilities/overview', name: 'UtilitiesOverview', component: () => import('@/views/utilities/UtilityOverview.vue'), meta: { requiresAuth: true } },
    { path: '/utilities/manage', name: 'UtilitiesAdmin', component: () => import('@/views/website/Utilities.vue'), meta: { requiresAuth: true } },

    // Contact Us
    {
      path: '/contact-us',
      name: 'ContactUs',
      component: () => import('@/views/contact/ContactUs.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/ios-watchface-push',
      name: 'IOSWatchfacePush',
      component: () => import('@/views/marketing/IOSWatchfacePush.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/wechat-watchface-push',
      name: 'WechatWatchfacePush',
      component: () => import('@/views/marketing/WechatWatchfacePush.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/companion-apps',
      name: 'CompanionApps',
      component: () => import('@/views/marketing/CompanionApps.vue'),
      meta: { requiresAuth: true }
    },
    // Marketing Email module (moved under /marketing)
    {
      path: '/marketing/email-templates',
      name: 'EmailTemplates',
      component: () => import('@/views/marketing/EmailTemplates.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/watchface-assets',
      name: 'WatchfaceMarketingAssets',
      component: () => import('@/views/marketing/WatchfaceMarketingAssets.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/email-templates/:id/edit',
      name: 'EmailTemplateEdit',
      component: () => import('@/views/marketing/EmailTemplateEdit.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/email-records',
      name: 'EmailRecords',
      component: () => import('@/views/dashboard/EmailRecords.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/credits-overview',
      name: 'CreditsOverview',
      component: () => import('@/views/ops/CreditsOverview.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/reward-rules',
      name: 'RewardRules',
      component: () => import('@/views/ops/RewardRules.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/reward-records',
      name: 'RewardRecords',
      component: () => import('@/views/ops/RewardRecords.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/redemptions',
      name: 'Redemptions',
      component: () => import('@/views/ops/Redemptions.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/marketing/miniapp/single-face-purchase',
      name: 'MiniappSingleFacePurchase',
      component: () => import('@/views/ops/SingleFacePurchase.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/marketing/cn/single-face-purchase',
      name: 'SingleFacePurchase',
      component: () => import('@/views/ops/SingleFacePurchase.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/marketing/cn/points-recharge',
      name: 'PointsRecharge',
      component: () => import('@/views/ops/PointsRecharge.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/marketing/studio/credit-amounts',
      name: 'StudioCreditAmounts',
      component: () => import('@/views/ops/StudioCreditAmounts.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/marketing/cn/rewards',
      name: 'CnProductRewards',
      component: () => import('@/views/ops/CnProductRewards.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/marketing/miniapp/rewards',
      name: 'MiniappProductRewards',
      component: () => import('@/views/ops/MiniappPoints.vue'),
      props: { mode: 'rewards' },
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/marketing/miniapp/redemptions',
      name: 'MiniappProductRedemptions',
      component: () => import('@/views/ops/MiniappPoints.vue'),
      props: { mode: 'redemptions' },
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/credit-grants',
      name: 'CreditGrants',
      component: () => import('@/views/ops/CreditGrants.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/ai-scenes',
      name: 'AiScenes',
      component: () => import('@/views/ops/AiScenes.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    { path: '/ops/points-ledger', name: 'PointsLedger', component: () => import('@/views/ops/PointsLedger.vue'), meta: { requiresAuth: true, creditsWorkspace: true } },
    // Ops module (new nested paths)
    {
      path: '/ops/db-backups',
      name: 'DbBackups',
      component: () => import('@/views/ops/DbBackups.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/ai-usage',
      name: 'AiUsage',
      component: () => import('@/views/ops/AiUsage.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/points-accounts',
      name: 'PointsAccounts',
      component: () => import('@/views/ops/PointsAccounts.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/credit-statistics',
      name: 'CreditStatistics',
      component: () => import('@/views/ops/CreditStatistics.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/ai-prices',
      name: 'AiPrices',
      component: () => import('@/views/ops/AiPrices.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/miniapp-points',
      name: 'MiniappPoints',
      redirect: to => ({ path: '/ops/reward-rules', query: { ...to.query, tab: 'miniapp' } }),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/user-rewards',
      name: 'UserRewards',
      redirect: to => ({ path: '/ops/reward-rules', query: { ...to.query, tab: 'users' } }),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/share-rewards',
      name: 'ShareRewards',
      redirect: to => ({ path: '/ops/reward-rules', query: { ...to.query, tab: 'visits' } }),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/creator-rewards',
      name: 'CreatorRewards',
      redirect: to => ({ path: '/ops/reward-rules', query: { ...to.query, tab: 'creators' } }),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/public-wrt',
      name: 'PublicWrt',
      component: () => import('@/views/ops/PublicWrt.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/watchface-rules',
      name: 'WatchfaceRules',
      component: () => import('@/views/ops/WatchfaceRules.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/ai-models',
      name: 'StudioAiModels',
      component: () => import('@/views/ops/StudioAiModels.vue'),
      meta: { requiresAuth: true, creditsWorkspace: true }
    },
    {
      path: '/ops/system-config',
      name: 'SystemConfig',
      component: () => import('@/views/ops/SystemConfig.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/feature-switches',
      name: 'FeatureSwitches',
      component: () => import('@/views/ops/FeatureSwitches.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/platform-versions',
      name: 'PlatformVersions',
      component: () => import('@/views/ops/PlatformVersions.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ops/s3-ops',
      name: 'S3Ops',
      component: () => import('@/views/ops/S3Ops.vue'),
      meta: { requiresAuth: true }
    },
    { path: '/orders/custom', name: 'CustomWatchfaceOrders', component: () => import('@/views/orders/CustomOrders.vue'), meta: { requiresAuth: true } },
    { path: '/orders/apple-transfers', name: 'ApplePurchaseTransfers', component: () => import('@/views/orders/AppleTransfers.vue'), meta: { requiresAuth: true } },
    { path: '/orders', redirect: '/orders/history' },
    { path: '/orders/wechat', redirect: '/orders/history' },
    // Orders module (new nested paths)
    {
      path: '/orders/history',
      name: 'OrdersHistory',
      component: () => import('@/views/orders/History.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/orders/entitlement-grants',
      name: 'EntitlementGrants',
      component: () => import('@/views/orders/EntitlementGrants.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/orders/discounts',
      name: 'OrdersDiscounts',
      component: () => import('@/views/orders/Discounts.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/subscription-plans',
      name: 'WebsiteSubscriptionPlans',
      component: () => import('@/views/orders/SubscriptionPlans.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/orders/subscription-plans',
      redirect: '/website/subscription-plans'
    },
    // Backward-compatible redirects
    {
      path: '/subscription-plans',
      redirect: '/website/subscription-plans'
    },
    {
      path: '/users/user-management',
      name: 'UserManagement',
      component: () => import('@/views/UserManagement.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/users/user-management/change-email',
      name: 'ChangeUserEmail',
      component: () => import('@/views/ChangeUserEmail.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/users/email-preferences',
      name: 'EmailPreferences',
      component: () => import('@/views/EmailPreferences.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/users/paddle-sync',
      name: 'PaddleSync',
      component: () => import('@/views/PaddleSync.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/users/role-management',
      name: 'RoleManagement',
      component: () => import('@/views/RoleManagement.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/users/dict',
      name: 'Dict',
      component: () => import('@/views/Dict.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard',
      name: 'Dashboard',
      component: () => import('@/views/dashboard/Dashboard.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/users',
      name: 'UserOverview',
      component: () => import('@/views/dashboard/UserOverview.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/downloads',
      name: 'DownloadRecords',
      component: () => import('@/views/dashboard/DownloadRecords.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/sales',
      name: 'DashboardSales',
      component: () => import('@/views/dashboard/SalesAnalytics.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/revenue',
      name: 'DashboardRevenue',
      component: () => import('@/views/dashboard/RevenueInsights.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/launch',
      name: 'DashboardLaunch',
      component: () => import('@/views/dashboard/LaunchStrategy.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/activations',
      name: 'DashboardActivations',
      component: () => import('@/views/dashboard/ActivationAnalytics.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/activations/user',
      name: 'ActivationUserDetail',
      component: () => import('@/views/dashboard/ActivationUserDetail.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/dashboard/value',
      name: 'DashboardValue',
      component: () => import('@/views/dashboard/ValueAnalytics.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/packaging/design-review',
      name: 'DesignReview',
      component: () => import('@/views/dashboard/packaging/DesignReview.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/packaging/packaging-logs',
      name: 'PackagingLogs',
      component: () => import('@/views/dashboard/packaging/PackagingLogs.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/packaging/packaging-queue',
      name: 'PackagingQueue',
      component: () => import('@/views/dashboard/packaging/PackagingQueue.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/packaging/packaging-dead-queue',
      name: 'PackagingDeadQueue',
      component: () => import('@/views/dashboard/packaging/PackagingDeadQueue.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products',
      name: 'Products',
      component: () => import('@/views/products/Products.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/recent-online',
      name: 'ProductsRecentOnline',
      redirect: { path: '/products', query: { online: 'last30' } },
      meta: { requiresAuth: true }
    },
    {
      path: '/products/bundles',
      name: 'Bundles',
      component: () => import('@/views/products/Bundles.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/designs',
      name: 'DesignAdmin',
      component: () => import('@/views/design/DesignAdmin.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/studio-conversion',
      name: 'StudioConversion',
      component: () => import('@/views/studio/StudioConversion.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/studio-memberships',
      name: 'StudioMembershipAnalytics',
      component: () => import('@/views/studio/StudioMembershipAnalytics.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/design/studio-memberships',
      redirect: '/website/studio-memberships'
    },
    {
      path: '/products/delete-from-garmin',
      name: 'DeleteFromGarmin',
      component: () => import('@/views/products/DeleteFromGarmin.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/search-analytics',
      name: 'DomesticSearchAnalytics',
      component: () => import('@/views/products/SearchAnalytics.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/search-records',
      name: 'SearchRecords',
      component: () => import('@/views/products/SearchRecords.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/final-search-keywords',
      name: 'FinalSearchKeywords',
      component: () => import('@/views/products/FinalSearchKeywords.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/product-keyword-candidates',
      name: 'ProductKeywordCandidates',
      component: () => import('@/views/products/ProductKeywordCandidates.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/product-keyword-scores',
      name: 'ProductKeywordScores',
      component: () => import('@/views/products/ProductKeywordScores.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/product-action-suggestions',
      name: 'ProductActionSuggestions',
      component: () => import('@/views/products/ProductActionSuggestions.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/search-keyword-pipeline',
      name: 'SearchKeywordPipeline',
      component: () => import('@/views/products/SearchKeywordPipeline.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/watchface-search-admin',
      name: 'WatchfaceSearchAdmin',
      component: () => import('@/views/products/WatchfaceSearchAdmin.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/garmin-push-messages',
      name: 'GarminPushMessages',
      component: () => import('@/views/garmin/PushMessages.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/garmin-devices',
      name: 'GarminDevices',
      component: () => import('@/views/products/GarminDevices.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/garmin-devices/:deviceId',
      name: 'GarminDeviceDetail',
      component: () => import('@/views/products/GarminDeviceDetail.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/products/device-un-support',
      name: 'ProductsDeviceUnSupport',
      component: () => import('@/views/products/DeviceUnSupport.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/merchant',
      name: 'Merchant',
      component: () => import('@/views/merchant/Merchant.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/merchant/tools',
      name: 'MerchantTools',
      component: () => import('@/views/merchant/MerchantTools.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/merchant/payouts',
      name: 'MerchantPayouts',
      component: () => import('@/views/merchant/MerchantPayouts.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/orders/refund',
      name: 'OrdersRefund',
      component: () => import('@/views/orders/OrdersRefund.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/orders/trials',
      name: 'OrdersTrials',
      component: () => import('@/views/orders/OrdersTrials.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/orders/paddle-refunds',
      name: 'OrdersPaddleRefunds',
      component: () => import('@/views/orders/OrdersPaddleRefunds.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/fonts',
      redirect: '/design/fonts'
    },
    {
      path: '/design/fonts',
      name: 'Fonts',
      component: () => import('@/views/dashboard/Fonts.vue'),
      meta: { requiresAuth: true }
    },
     {
      path: '/ga/short-links',
      name: 'GaShortLinks',
      component: () => import('@/views/ga/GaShortLinks.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ga/garminface',
      name: 'GarminFaceTraffic',
      component: () => import('@/views/ga/GarminFaceTraffic.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ga/click-events',
      name: 'GaClickEvents',
      component: () => import('@/views/ga/GaClickEvents.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/ga/promoter-coupons',
      name: 'PromoterCoupons',
      component: () => import('@/views/ga/PromoterCoupons.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/miniapp/promoter-applications',
      name: 'PromoterApplications',
      component: () => import('@/views/marketing/PromoterApplications.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/campaign-plans',
      name: 'CampaignPlans',
      redirect: to => ({ path: to.query.create === '1' ? '/marketing/campaigns/new' : '/marketing/campaigns', query: to.query }),
      meta: { requiresAuth: true, title: '周期邮件计划' }
    },
    {
      path: '/marketing/campaigns',
      name: 'Campaigns',
      component: () => import('@/views/marketing/MarketingWorkspace.vue'),
      meta: { requiresAuth: true }
    },
    { path: '/marketing/campaigns/new', name: 'CampaignWizardNew', component: () => import('@/views/marketing/CampaignWizard.vue'), meta: { requiresAuth: true } },
    { path: '/marketing/campaigns/:id', redirect: to => `/marketing/campaigns/${to.params.id}/edit` },
    { path: '/marketing/campaigns/:id/edit', name: 'CampaignWizardEdit', component: () => import('@/views/marketing/CampaignWizard.vue'), meta: { requiresAuth: true } },
    { path: '/marketing/campaigns/history', name: 'CampaignHistory', component: () => import('@/views/marketing/Campaigns.vue'), meta: { requiresAuth: true } },
    {
      path: '/marketing/customers',
      name: 'Customers',
      component: () => import('@/views/marketing/Customers.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/tags',
      name: 'Tags',
      component: () => import('@/views/marketing/Tags.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/segments',
      name: 'Segments',
      component: () => import('@/views/marketing/Segments.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/segments/:id',
      name: 'SegmentDetail',
      component: () => import('@/views/marketing/SegmentDetail.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/user-profiles',
      name: 'UserProfiles',
      component: () => import('@/views/marketing/UserProfiles.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing/push-records',
      name: 'CampaignPushRecords',
      beforeEnter: to => Number(to.query.campaignId) > 0 ? true : '/marketing/campaigns/history',
      component: () => import('@/views/marketing/CampaignPushRecords.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/marketing',
      redirect: '/marketing/campaigns'
    },
    {
      path: '/analog-assets',
      redirect: '/design/analog-assets'
    },
    {
      path: '/design/analog-assets',
      name: 'AnalogAssets',
      component: () => import('@/views/design/AnalogAssets.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/icon-library',
      redirect: '/design/icon-library'
    },
    {
      path: '/design/icon-library',
      name: 'IconLibrary',
      component: () => import('@/views/icons/IconLibrary.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/design/inspirations',
      name: 'DesignInspirations',
      component: () => import('@/views/design/InspirationAdmin.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/design',
      redirect: '/design/inspirations'
    },
    {
      path: '/data-type-options',
      name: 'DataTypeOptions',
      component: () => import('@/views/dashboard/data-options/DataTypeOptionsPage.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/color-type-options',
      name: 'ColorTypeOptions',
      component: () => import('@/views/dashboard/system/ColorTypeOptions.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/diagnostic-reports',
      name: 'DiagnosticReports',
      component: () => import('@/views/dashboard/DiagnosticReports.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/tickets',
      name: 'Tickets',
      component: () => import('@/views/dashboard/Tickets.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/profile',
      name: 'Profile',
      component: () => import('@/views/Profile.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/user-management',
      redirect: '/users/user-management'
    },
    {
      path: '/user-management/change-email',
      redirect: '/users/user-management/change-email'
    },
    {
      path: '/role-management',
      redirect: '/users/role-management'
    },
    {
      path: '/dict',
      redirect: '/users/dict'
    },
    {
      path: '/system/template-variables',
      name: 'TemplateVariables',
      component: () => import('@/views/dashboard/system/TemplateVariables.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/tags',
      name: 'ProductTags',
      component: () => import('@/views/website/ProductTags.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/categories',
      name: 'WebsiteCategories',
      component: () => import('@/views/website/Categories.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/device-picks',
      name: 'WebsiteDevicePicks',
      component: () => import('@/views/website/DevicePicks.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/categories/:id',
      name: 'WebsiteCategoryDetail',
      component: () => import('@/views/website/CategoryDetail.vue'),
      meta: { requiresAuth: true, breadcrumbParent: '/website/categories', breadcrumbTitle: '分类详情' }
    },
    {
      path: '/website/home-v2',
      name: 'DailyHomeCenter',
      component: () => import('@/views/website/DailyHomeCenter.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/ios-home-recommendations',
      name: 'IosHomeRecommendations',
      component: () => import('@/views/website/IosHomeRecommendations.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/website/home-banners',
      name: 'WebsiteHomeBanners',
      component: () => import('@/components/ops/WechatHomeBanners.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/auth/callback',
      name: 'AuthCallback',
      component: () => import('@/views/AuthCallback.vue'),
      meta: { requiresAuth: false }
    },
    // Meter module
    {
      path: '/meter/score',
      name: 'MeterScore',
      component: () => import('@/views/meter/MeterScore.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/meter/device',
      redirect: '/meter/app'
    },
    {
      path: '/meter/app',
      name: 'MeterAppDetail',
      component: () => import('@/views/meter/AppDetail.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/meter/operation',
      name: 'MeterOperation',
      component: () => import('@/views/meter/MeterOperation.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/meter',
      redirect: '/meter/score'
    },
    {
      path: '/',
      redirect: '/dashboard'
    },
   
  ]
})

// 路由守卫
router.beforeEach((to, _, next) => {
  const userStore = useUserStore()
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)

  if (requiresAuth && !userStore.userInfo) {
    redirectToSsoLogin('dashboard')
    return
  } else {
    next()
  }
})

export default router
