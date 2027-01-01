export const appleCatalogEnabled = import.meta.env?.VITE_WRISTO_APPLE_CATALOG === 'true'

export interface SubMenuItem {
  key: string
  title: string
  icon?: string
  path?: string
  children?: SubMenuItem[]
}

export interface TopMenuGroup {
  key: string
  title: string
  icon?: string
  basePaths: string[]
  children: SubMenuItem[]
}

const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/'

const menuPathMatches = (menuPath: string, currentPath: string) => {
  const normalizedMenuPath = normalizePath(menuPath)
  const normalizedCurrentPath = normalizePath(currentPath)
  if (normalizedMenuPath === normalizedCurrentPath) return true

  if (!normalizedMenuPath.includes(':')) return false

  const pattern = normalizedMenuPath
    .split('/')
    .map((segment) => (segment.startsWith(':') ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/')
  return new RegExp(`^${pattern}$`).test(normalizedCurrentPath)
}

export const hasMatchingChildPath = (items: SubMenuItem[], currentPath: string): boolean => {
  return items.some((item) => {
    if (item.path && menuPathMatches(item.path, currentPath)) return true
    return item.children ? hasMatchingChildPath(item.children, currentPath) : false
  })
}

const matchesBasePath = (group: TopMenuGroup, currentPath: string) => {
  return group.basePaths.some((basePath) => {
    const normalizedBasePath = normalizePath(basePath)
    const normalizedCurrentPath = normalizePath(currentPath)
    return (
      normalizedCurrentPath === normalizedBasePath || normalizedCurrentPath.startsWith(`${normalizedBasePath}/`)
    )
  })
}

const matchingBasePathLength = (group: TopMenuGroup, currentPath: string) =>
  Math.max(
    0,
    ...group.basePaths
      .filter((basePath) => matchesBasePath({ ...group, basePaths: [basePath] }, currentPath))
      .map((path) => path.length),
  )

export const resolveActiveTopMenu = (currentPath: string) => {
  return (
    topMenus.find((group) => hasMatchingChildPath(group.children, currentPath)) ||
    [...topMenus]
      .sort((a, b) => matchingBasePathLength(b, currentPath) - matchingBasePathLength(a, currentPath))
      .find((group) => matchesBasePath(group, currentPath)) ||
    topMenus[0]
  )
}

export const isTopMenuActive = (group: TopMenuGroup, currentPath: string) =>
  resolveActiveTopMenu(currentPath)?.key === group.key

export const findFirstPath = (items: SubMenuItem[] | undefined): string | undefined => {
  if (!items?.length) return
  for (const item of items) {
    if (item.path) return item.path
    const nested = findFirstPath(item.children)
    if (nested) return nested
  }
}

export const topMenus: TopMenuGroup[] = [
  {
    key: 'home',
    title: '工作台',
    icon: 'House',
    basePaths: ['/dashboard'],
    children: [
      {
        key: 'dashboard-overview',
        title: '工作台',
        icon: 'DataBoard',
        path: '/dashboard',
      },
    ],
  },
  {
    key: 'tasks',
    title: '任务中心',
    icon: 'List',
    basePaths: ['/dashboard/tasks'],
    children: [{ key: 'task-center', title: '任务中心', path: '/dashboard/tasks' }],
  },
  {
    key: 'analytics',
    title: '数据分析',
    icon: 'TrendCharts',
    basePaths: ['/dashboard/users', '/dashboard/activations'],
    children: [
      {
        key: 'dashboard-downloads',
        title: '下载分析',
        icon: 'Download',
        path: '/dashboard/downloads',
      },
      {
        key: 'dashboard-sales',
        title: '销售分析',
        icon: 'TrendCharts',
        path: '/dashboard/sales',
      },
      {
        key: 'dashboard-revenue',
        title: '收入洞察',
        icon: 'DataAnalysis',
        path: '/dashboard/revenue',
      },
      {
        key: 'dashboard-activations',
        title: '激活分析',
        icon: 'Histogram',
        path: '/dashboard/activations',
      },
      {
        key: 'dashboard-users',
        title: '用户统计',
        icon: 'User',
        path: '/dashboard/users',
      },
      {
        key: 'activation-user-detail',
        title: '邮箱激活详情',
        icon: 'User',
        path: '/dashboard/activations/user',
      },
      {
        key: 'dashboard-value',
        title: '价值分析',
        icon: 'Histogram',
        path: '/dashboard/value',
      },
      {
        key: 'studio-conversion',
        title: 'Studio 转化',
        icon: 'Coin',
        path: '/website/studio-conversion',
      },
      {
        key: 'dashboard-launch',
        title: '上线策略',
        icon: 'Promotion',
        path: '/dashboard/launch',
      },
    ],
  },
  {
    key: 'app-operations',
    title: '表盘管理',
    icon: 'Watch',
    basePaths: ['/products', '/website/categories', '/website/device-picks', '/website/tags', '/meter'],
    children: [
      {
        key: 'app-management',
        title: '应用管理',
        icon: 'Grid',
        children: [
          {
            key: 'products',
            title: '应用列表',
            icon: 'Grid',
            path: '/products',
          },
          {
            key: 'product-tags',
            title: '标签管理',
            icon: 'CollectionTag',
            path: '/website/tags',
          },
          {
            key: 'categories',
            title: '分类管理',
            icon: 'FolderOpened',
            path: '/website/categories',
          },
          {
            key: 'device-picks',
            title: '设备分类推荐',
            icon: 'Watch',
            path: '/website/device-picks',
          },
        ],
      },
      {
        key: 'garmin-ecosystem',
        title: 'Garmin 生态',
        icon: 'Monitor',
        children: [
          {
            key: 'garmin-push-messages',
            title: '佳明推送消息',
            icon: 'Bell',
            path: '/products/garmin-push-messages',
          },
          {
            key: 'garmin-devices',
            title: '佳明设备',
            icon: 'Monitor',
            path: '/products/garmin-devices',
          },
          {
            key: 'device-un-support',
            title: '未支持应用',
            icon: 'Warning',
            path: '/products/device-un-support',
          },
          {
            key: 'delete-from-garmin',
            title: '从佳明商城删除',
            icon: 'Delete',
            path: '/products/delete-from-garmin',
          },
        ],
      },
      {
        key: 'search-operations',
        title: '搜索运营',
        icon: 'Search',
        children: [
          {
            key: 'domestic-search-analytics',
            title: '国内搜索分析',
            icon: 'Histogram',
            path: '/products/search-analytics',
          },
          {
            key: 'search-records-list',
            title: '搜索记录',
            icon: 'Document',
            path: '/products/search-records',
          },
          {
            key: 'final-search-keywords',
            title: '结果词',
            icon: 'Aim',
            path: '/products/final-search-keywords',
          },
          {
            key: 'product-keyword-candidates',
            title: '产品候选关键词',
            icon: 'Collection',
            path: '/products/product-keyword-candidates',
          },
          {
            key: 'product-keyword-scores',
            title: '评分表',
            icon: 'Histogram',
            path: '/products/product-keyword-scores',
          },
          {
            key: 'product-action-suggestions',
            title: '动作建议',
            icon: 'Compass',
            path: '/products/product-action-suggestions',
          },
          {
            key: 'search-keyword-pipeline',
            title: '动作流水线任务',
            icon: 'Operation',
            path: '/products/search-keyword-pipeline',
          },
          {
            key: 'watchface-search-admin',
            title: '搜索引擎管理',
            icon: 'Setting',
            path: '/products/watchface-search-admin',
          },
        ],
      },
      {
        key: 'app-monitoring',
        title: '应用监控',
        icon: 'Monitor',
        children: [
          {
            key: 'meter-score',
            title: '健康评分排行',
            icon: 'TrendCharts',
            path: '/meter/score',
          },
          {
            key: 'meter-app',
            title: '应用详情',
            icon: 'DataAnalysis',
            path: '/meter/app',
          },
          {
            key: 'meter-operation',
            title: '运维操作',
            icon: 'Operation',
            path: '/meter/operation',
          },
        ],
      },
    ],
  },
  {
    key: 'content-production',
    title: '创作与设计',
    icon: 'EditPen',
    basePaths: [
      '/design',
      '/packaging',
      '/themes',
      '/data-type-options',
      '/color-type-options',
      '/system/template-variables',
    ],
    children: [
      {
        key: 'design-management',
        title: '设计管理',
        icon: 'View',
        children: [
          {
            key: 'design-review',
            title: '设计审核',
            icon: 'View',
            path: '/packaging/design-review',
          },
          {
            key: 'designs',
            title: '设计列表',
            icon: 'Brush',
            path: '/products/designs',
          },
          {
            key: 'inspirations',
            title: '设计灵感',
            icon: 'MagicStick',
            path: '/design/inspirations',
          },
        ],
      },
      {
        key: 'asset-resources',
        title: '素材资源',
        icon: 'Collection',
        children: [
          {
            key: 'fonts-manage',
            title: '字体管理',
            icon: 'Document',
            path: '/design/fonts',
          },
          {
            key: 'icon-library',
            title: '图标字典',
            icon: 'Collection',
            path: '/design/icon-library',
          },
          {
            key: 'analog-assets',
            title: '指针表盘素材',
            icon: 'Compass',
            path: '/design/analog-assets',
          },
        ],
      },
      {
        key: 'data-styles',
        title: '数据与样式',
        icon: 'Grid',
        children: [
          {
            key: 'data-type-options',
            title: '数据项',
            icon: 'Grid',
            path: '/data-type-options',
          },
          {
            key: 'template-variables',
            title: '模板变量',
            icon: 'Files',
            path: '/system/template-variables',
          },
          {
            key: 'color-type-options',
            title: '颜色配置',
            icon: 'BrushFilled',
            path: '/color-type-options',
          },
        ],
      },
      {
        key: 'build-release',
        title: '构建发布',
        icon: 'Box',
        children: [
          {
            key: 'packaging-logs',
            title: '打包记录',
            icon: 'DocumentChecked',
            path: '/packaging/packaging-logs',
          },
          {
            key: 'packaging-queue',
            title: '打包任务队列',
            icon: 'Box',
            path: '/packaging/packaging-queue',
          },
          {
            key: 'packaging-dead-queue',
            title: '失败队列',
            icon: 'Warning',
            path: '/packaging/packaging-dead-queue',
          },
        ],
      },
    ],
  },
  {
    key: 'user-center',
    title: '用户管理',
    icon: 'User',
    basePaths: [
      '/users',
      '/profile',
      '/account',
      '/marketing/user-profiles',
      '/marketing/segments',
      '/ops/points-accounts',
      '/ops/points-ledger',
    ],
    children: [
      {
        key: 'user-management',
        title: '用户管理',
        icon: 'User',
        path: '/users/user-management',
      },
      {
        key: 'user-profiles',
        title: '用户画像',
        icon: 'Avatar',
        path: '/marketing/user-profiles',
      },
      {
        key: 'segments',
        title: '用户分群',
        icon: 'UserFilled',
        path: '/marketing/segments',
      },
      {
        key: 'points-accounts',
        title: '统一用户账户',
        icon: 'Coin',
        path: '/ops/points-accounts',
      },
      {
        key: 'points-ledger',
        title: '全平台收支流水',
        icon: 'Coin',
        path: '/ops/points-ledger',
      },
      {
        key: 'change-user-email',
        title: '变更用户邮箱',
        icon: 'Message',
        path: '/users/user-management/change-email',
      },
      {
        key: 'email-preferences',
        title: '用户隐私',
        icon: 'Lock',
        path: '/users/email-preferences',
      },
      {
        key: 'profile',
        title: '个人资料',
        icon: 'Avatar',
        path: '/profile',
      },
    ],
  },
  {
    key: 'users-transactions',
    title: '订单与交易',
    icon: 'ShoppingCart',
    basePaths: ['/orders', '/website/subscription-plans'],
    children: [
      {
        key: 'orders-entitlements',
        title: '订单与权益',
        icon: 'CreditCard',
        children: [
          {
            key: 'history',
            title: '订单记录',
            icon: 'Document',
            path: '/orders/history',
          },
          {
            key: 'custom-watchface-orders',
            title: '定制订单',
            icon: 'EditPen',
            path: '/orders/custom',
          },
          {
            key: 'apple-transfers',
            title: 'Apple 购买迁移',
            icon: 'Switch',
            path: '/orders/apple-transfers',
          },
          {
            key: 'entitlement-grants',
            title: '赠送权益',
            icon: 'Key',
            path: '/orders/entitlement-grants',
          },
          {
            key: 'trial-records',
            title: '试用记录',
            icon: 'Tickets',
            path: '/orders/trials',
          },
        ],
      },
      {
        key: 'memberships-subscriptions',
        title: '会员与订阅',
        icon: 'CreditCard',
        children: [
          {
            key: 'subscription-plans',
            title: '订阅计划',
            icon: 'Notebook',
            path: '/website/subscription-plans',
          },
          {
            key: 'bundles',
            title: 'Bundle 管理',
            icon: 'Box',
            path: '/products/bundles',
          },
        ],
      },
      {
        key: 'after-sales-promotions',
        title: '售后与优惠',
        icon: 'Money',
        children: [
          {
            key: 'refund',
            title: '订单退款',
            icon: 'Money',
            path: '/orders/refund',
          },
          {
            key: 'paddle-refunds',
            title: 'Paddle 退款查询',
            icon: 'CreditCard',
            path: '/orders/paddle-refunds',
          },
          {
            key: 'discounts',
            title: '优惠管理',
            icon: 'Discount',
            path: '/orders/discounts',
          },
        ],
      },
      {
        key: 'paddle-sync',
        title: 'Paddle 用户同步',
        icon: 'CreditCard',
        path: '/users/paddle-sync',
      },
    ],
  },
  {
    key: 'merchants',
    title: '商家与结算',
    icon: 'Shop',
    basePaths: ['/merchant'],
    children: [
      {
        key: 'merchant',
        title: '商家管理',
        icon: 'OfficeBuilding',
        path: '/merchant',
      },
      {
        key: 'merchant-tools',
        title: '商家工具',
        icon: 'Tools',
        path: '/merchant/tools',
      },
      {
        key: 'merchant-payouts',
        title: '结算管理',
        icon: 'Money',
        path: '/merchant/payouts',
      },
    ],
  },
  {
    key: 'marketing-growth',
    title: '营销中心',
    icon: 'Promotion',
    basePaths: ['/marketing', '/ga', '/email-records'],
    children: [
      {
        key: 'mail',
        title: '邮件营销',
        children: [
          {
            key: 'promotion-campaigns',
            title: '邮件营销',
            icon: 'Promotion',
            path: '/marketing/campaigns',
          },
          {
            key: 'email-templates',
            title: '邮件模板',
            icon: 'MessageBox',
            path: '/marketing/email-templates',
          },
          {
            key: 'email-records',
            title: '邮件发送历史',
            icon: 'Message',
            path: '/email-records',
          },
        ],
      },
      {
        key: 'push',
        title: '消息推送',
        children: [
          {
            key: 'ios-watchface-push',
            title: 'iOS 每日精选推送',
            icon: 'Bell',
            path: '/marketing/ios-watchface-push',
          },
          {
            key: 'wechat-watchface-push',
            title: '微信新作品推送',
            icon: 'ChatDotRound',
            path: '/marketing/wechat-watchface-push',
          },
        ],
      },
      {
        key: 'ga-short-links',
        title: '短链配置',
        icon: 'Link',
        path: '/ga/short-links',
      },
      {
        key: 'ga-garminface',
        title: 'GarminFace 引流',
        icon: 'TrendCharts',
        path: '/ga/garminface',
      },
      {
        key: 'ga-click-events',
        title: '点击事件',
        icon: 'Aim',
        path: '/ga/click-events',
      },
      {
        key: 'ga-promoter-coupons',
        title: '口令管理',
        icon: 'Discount',
        path: '/ga/promoter-coupons',
      },
      {
        key: 'watchface-assets',
        title: '表盘营销资产',
        icon: 'Picture',
        path: '/marketing/watchface-assets',
      },
    ],
  },
  {
    key: 'channels',
    title: '渠道运营',
    icon: 'Connection',
    basePaths: [
      '/looks',
      '/website/home-banners',
      '/website/home-v2',
      '/website/ios-home-recommendations',
      '/website/studio-memberships',
      '/marketing/miniapp',
      '/marketing/cn',
    ],
    children: [
      {
        key: 'wechat-miniapp',
        title: '微信小程序',
        children: [
          {
            key: 'promoter-applications',
            title: '推广员申请审核',
            icon: 'DocumentChecked',
            path: '/marketing/miniapp/promoter-applications',
          },
          {
            key: 'miniapp-single-face-purchase',
            title: '小程序单表盘购买与价格点',
            icon: 'ShoppingCart',
            path: '/marketing/miniapp/single-face-purchase',
          },
          {
            key: 'website-home-banners',
            title: '小程序首页 Banner',
            icon: 'Picture',
            path: '/website/home-banners',
          },
        ],
      },
      {
        key: 'shared-home',
        title: '跨平台推荐',
        children: [
          {
            key: 'daily-home', title: '首页推荐中心', icon: 'Star', path: '/website/home-v2',
          },
        ],
      },
      {
        key: 'ios-operations',
        title: 'iOS',
        children: [
          {
            key: 'ios-home-recommendations',
            title: 'iOS 首页 Banner',
            icon: 'Picture',
            path: '/website/ios-home-recommendations',
          },
          {
            key: 'looks-reviews',
            title: '穿搭内容归档',
            icon: 'DocumentChecked',
            path: '/looks/reviews',
          },
          {
            key: 'looks-reports',
            title: '穿搭举报归档',
            icon: 'Warning',
            path: '/looks/reports',
          },
        ],
      },
      {
        key: 'cn-website',
        title: '国内网站',
        children: [
          {
            key: 'single-face-purchase',
            title: '国内网站单表盘购买',
            icon: 'ShoppingCart',
            path: '/marketing/cn/single-face-purchase',
          },
        ],
      },
      {
        key: 'studio-memberships',
        title: 'Studio 会员',
        icon: 'Coin',
        path: '/website/studio-memberships',
      },
      {
        key: 'companion-apps',
        title: 'App 引流统计与下载地址',
        icon: 'Link',
        path: '/marketing/companion-apps',
      },
    ],
  },
  {
    key: 'credits-ai',
    title: '积分与 AI',
    icon: 'Coin',
    basePaths: [
      '/ops/credit-grants',
      '/ops/miniapp-points',
      '/ops/user-rewards',
      '/ops/share-rewards',
      '/ops/creator-rewards',
      '/marketing/studio',
    ],
    children: [
      {
        key: 'credits-overview',
        title: '综合运营总览',
        icon: 'Coin',
        path: '/ops/credits-overview',
      },
      {
        key: 'points',
        title: '积分',
        children: [
          {
            key: 'points-recharge',
            title: '积分充值',
            icon: 'Coin',
            path: '/marketing/cn/points-recharge',
          },
          {
            key: 'miniapp-rewards',
            title: '小程序任务奖励',
            icon: 'Coin',
            path: '/marketing/miniapp/rewards',
          },
          {
            key: 'miniapp-redemptions',
            title: '小程序兑换配置',
            icon: 'Coin',
            path: '/marketing/miniapp/redemptions',
          },
          {
            key: 'cn-rewards',
            title: '国内网站奖励与兑换',
            icon: 'Coin',
            path: '/marketing/cn/rewards',
          },
          {
            key: 'redemptions',
            title: '国内网站兑换记录',
            icon: 'Coin',
            path: '/ops/redemptions',
          },
          {
            key: 'reward-rules',
            title: '跨产品奖励规则',
            icon: 'Coin',
            path: '/ops/reward-rules',
          },
          {
            key: 'reward-records',
            title: '奖励记录与审核',
            icon: 'Coin',
            path: '/ops/reward-records',
          },
        ],
      },
      {
        key: 'ai',
        title: 'Studio AI 点数',
        children: [
          {
            key: 'studio-credit-amounts',
            title: '套餐 AI 点数',
            icon: 'Coin',
            path: '/marketing/studio/credit-amounts',
          },
          {
            key: 'credit-statistics',
            title: 'AI 点数收支',
            icon: 'Coin',
            path: '/ops/credit-statistics',
          },
          {
            key: 'ai-scenes',
            title: '场景与扣点',
            icon: 'Coin',
            path: '/ops/ai-scenes',
          },
          {
            key: 'ai-usage',
            title: '用量与成本',
            icon: 'Coin',
            path: '/ops/ai-usage',
          },
          {
            key: 'ai-models',
            title: '模型与供应商',
            icon: 'Coin',
            path: '/ops/ai-models',
          },
          {
            key: 'ai-prices',
            title: '成本价格',
            icon: 'Coin',
            path: '/ops/ai-prices',
          },
        ],
      },
      {
        key: 'public-wrt',
        title: 'WRT 在线编译',
        icon: 'Coin',
        path: '/ops/public-wrt',
      },
      {
        key: 'watchface-rules',
        title: '表盘生成规则',
        icon: 'Coin',
        path: '/ops/watchface-rules',
      },
    ],
  },
  {
    key: 'service',
    title: '客户服务',
    icon: 'Headset',
    basePaths: ['/tickets', '/contact-us', '/diagnostic-reports'],
    children: [
      {
        key: 'tickets',
        title: '工单管理',
        icon: 'Tickets',
        path: '/tickets',
      },
      {
        key: 'contact-us',
        title: '用户反馈',
        icon: 'ChatDotRound',
        path: '/contact-us',
      },
      {
        key: 'diagnostic-reports',
        title: '用户错误日志上传',
        icon: 'Tickets',
        path: '/diagnostic-reports',
      },
    ],
  },
  {
    key: 'iwatch',
    title: 'Apple Watch',
    icon: 'Watch',
    basePaths: appleCatalogEnabled ? ['/apple-watch', '/iwatch'] : ['/iwatch'],
    children: appleCatalogEnabled ? [
      { key: 'apple-catalog', title: '商品与审核', icon: 'Watch', path: '/apple-watch/catalog' },
      { key: 'apple-home', title: '首页运营', icon: 'Picture', path: '/apple-watch/home' },
      { key: 'apple-insights', title: '数据与反馈', icon: 'DataAnalysis', path: '/apple-watch/insights' },
    ] : [
      {
        key: 'iwatch-overview',
        title: '数据概览',
        icon: 'DataAnalysis',
        path: '/iwatch/overview',
      },
      {
        key: 'iwatch-content',
        title: 'Apple Watch 内容',
        icon: 'Watch',
        path: '/iwatch/content',
      },
      {
        key: 'iwatch-reviews',
        title: '新设计待验收',
        icon: 'DocumentChecked',
        path: '/iwatch/reviews',
      },
    ],
  },
  {
    key: 'games',
    title: '小游戏',
    icon: 'Trophy',
    basePaths: ['/games'],
    children: [
      {
        key: 'games-overview',
        title: '运营总览',
        icon: 'DataAnalysis',
        path: '/games/overview',
      },
      {
        key: 'games-manage',
        title: '游戏管理',
        icon: 'FolderOpened',
        path: '/games/manage',
      },
    ],
  },
  {
    key: 'utilities',
    title: '实用工具',
    icon: 'Tools',
    basePaths: ['/utilities'],
    children: [
      {
        key: 'utilities-overview',
        title: '运营总览',
        icon: 'DataAnalysis',
        path: '/utilities/overview',
      },
      {
        key: 'utilities-manage',
        title: '工具管理',
        icon: 'FolderOpened',
        path: '/utilities/manage',
      },
    ],
  },
  {
    key: 'system',
    title: '系统管理',
    icon: 'Setting',
    basePaths: ['/ops/system-config'],
    children: [
      {
        key: 'role-management',
        title: '角色管理',
        icon: 'Key',
        path: '/users/role-management',
      },
      {
        key: 'dict',
        title: '字典管理',
        icon: 'Collection',
        path: '/users/dict',
      },
      {
        key: 'system-config',
        title: '系统配置',
        icon: 'Setting',
        path: '/ops/system-config',
      },
      {
        key: 'feature-switches',
        title: '功能开关',
        icon: 'Setting',
        path: '/ops/feature-switches',
      },
      {
        key: 'platform-versions',
        title: '平台版本',
        icon: 'Connection',
        path: '/ops/platform-versions',
      },
    ],
  },
  {
    key: 'platform-operations',
    title: '平台运维',
    icon: 'Monitor',
    basePaths: ['/ops'],
    children: [
      {
        key: 'db-backups',
        title: '数据库备份',
        icon: 'Files',
        path: '/ops/db-backups',
      },
      {
        key: 's3-ops',
        title: 'S3 运维',
        icon: 'Cpu',
        path: '/ops/s3-ops',
      },
    ],
  },
]

export const navigationSections = [
  { title: '工作空间', start: 'home' },
  { title: '核心业务', start: 'app-operations' },
  { title: '增长与运营', start: 'marketing-growth' },
  { title: '产品与服务', start: 'iwatch' },
  { title: '平台管理', start: 'system' },
]

export interface Destination {
  path: string
  key: string
  title: string
  context: string
}
function destinations(items: SubMenuItem[], context: string): Destination[] {
  return items.flatMap((item) =>
    item.children
      ? destinations(item.children, context + ' / ' + item.title)
      : item.path
        ? [{ key: item.key, path: item.path, title: item.title, context }]
        : [],
  )
}
export const menuPages = topMenus.flatMap((group) => destinations(group.children, group.title))
export function searchPages(query: string) {
  const words = query.trim().toLowerCase().split(/\s+/)
  return menuPages.filter((page) => {
    const text = [page.title, page.context, page.path, page.key].join(' ').toLowerCase()
    return words.every((word) => text.includes(word))
  })
}
