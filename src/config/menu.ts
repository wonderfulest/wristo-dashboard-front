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
    return normalizedCurrentPath === normalizedBasePath || normalizedCurrentPath.startsWith(`${normalizedBasePath}/`)
  })
}

const matchingBasePathLength = (group: TopMenuGroup, currentPath: string) => Math.max(
  0,
  ...group.basePaths.filter((basePath) => matchesBasePath({ ...group, basePaths: [basePath] }, currentPath)).map((path) => path.length),
)

export const resolveActiveTopMenu = (currentPath: string) => {
  return topMenus.find((group) => hasMatchingChildPath(group.children, currentPath))
    || [...topMenus].sort((a, b) => matchingBasePathLength(b, currentPath) - matchingBasePathLength(a, currentPath)).find((group) => matchesBasePath(group, currentPath))
    || topMenus[0]
}

export const isTopMenuActive = (group: TopMenuGroup, currentPath: string) => resolveActiveTopMenu(currentPath)?.key === group.key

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
    title: '首页',
    icon: 'House',
    basePaths: ['/dashboard'],
    children: [
      { key: 'dashboard-overview', title: '业务概览', icon: 'DataBoard', path: '/dashboard' },
      { key: 'dashboard-downloads', title: '下载分析', icon: 'Download', path: '/dashboard/downloads' },
      { key: 'dashboard-sales', title: '销售分析', icon: 'TrendCharts', path: '/dashboard/sales' },
      { key: 'dashboard-activations', title: '激活分析', icon: 'Histogram', path: '/dashboard/activations' },
      { key: 'dashboard-launch', title: '上线策略', icon: 'Promotion', path: '/dashboard/launch' },
      { key: 'dashboard-value', title: '价值分析', icon: 'Histogram', path: '/dashboard/value' },
    ],
  },
  {
    key: 'marketing-growth',
    title: '产品运营',
    icon: 'Promotion',
    basePaths: ['/marketing', '/ga', '/email-records', '/looks', '/website/home-banners', '/website/ios-home-recommendations', '/website/studio-memberships', '/website/studio-conversion', '/ops/credit-grants', '/ops/miniapp-points', '/ops/user-rewards', '/ops/share-rewards', '/ops/creator-rewards'],
    children: [
      { key: 'wechat-miniapp', title: '微信小程序', icon: 'ChatDotRound', children: [
        { key: 'promoter-applications', title: '推广员申请审核', icon: 'DocumentChecked', path: '/marketing/miniapp/promoter-applications' },
        { key: 'miniapp-single-face-purchase', title: '单表盘购买', icon: 'ShoppingCart', path: '/marketing/miniapp/single-face-purchase' },
        { key: 'website-home-banners', title: '首页 Banner', icon: 'Picture', path: '/website/home-banners' },
        { key: 'miniapp-rewards', title: '任务奖励', icon: 'Coin', path: '/marketing/miniapp/rewards' },
        { key: 'miniapp-redemptions', title: '兑换配置', icon: 'Coin', path: '/marketing/miniapp/redemptions' },
        { key: 'wechat-watchface-push', title: '微信新作品推送', icon: 'ChatDotRound', path: '/marketing/wechat-watchface-push' },
      ] },
      { key: 'ios-operations', title: 'iOS', icon: 'Bell', children: [
        { key: 'ios-home-recommendations', title: '首页 Banner', icon: 'Picture', path: '/website/ios-home-recommendations' },
        { key: 'ios-watchface-push', title: 'iOS 每日精选推送', icon: 'Bell', path: '/marketing/ios-watchface-push' },
        { key: 'looks-reviews', title: 'Looks 内容审核', icon: 'DocumentChecked', path: '/looks/reviews' },
        { key: 'looks-reports', title: 'Looks 举报', icon: 'Warning', path: '/looks/reports' },
      ] },
      { key: 'overseas-website', title: '国外网站', icon: 'Monitor', children: [
        { key: 'promotion-campaigns', title: '邮件营销', icon: 'Promotion', path: '/marketing/campaigns' },
        { key: 'email-templates', title: '邮件模板', icon: 'MessageBox', path: '/marketing/email-templates' },
        { key: 'email-records', title: '邮件发送历史', icon: 'Message', path: '/email-records' },
        { key: 'ga-short-links', title: '短链配置', icon: 'Link', path: '/ga/short-links' },
        { key: 'ga-click-events', title: '点击事件', icon: 'Aim', path: '/ga/click-events' },
        { key: 'ga-promoter-coupons', title: '口令管理', icon: 'Discount', path: '/ga/promoter-coupons' },
      ] },
      { key: 'cn-website', title: '国内网站', icon: 'Monitor', children: [
        { key: 'single-face-purchase', title: '单表盘购买', icon: 'ShoppingCart', path: '/marketing/cn/single-face-purchase' },
        { key: 'points-recharge', title: '积分充值', icon: 'Coin', path: '/marketing/cn/points-recharge' },
        { key: 'cn-rewards', title: '奖励与兑换配置', icon: 'Coin', path: '/marketing/cn/rewards' },
        { key: 'redemptions', title: '兑换记录与管理', icon: 'Coin', path: '/ops/redemptions' },
      ] },
      { key: 'studio-operations', title: 'Studio', icon: 'Monitor', children: [
        { key: 'studio-memberships', title: 'Studio 会员', icon: 'Coin', path: '/website/studio-memberships' },
        { key: 'studio-conversion', title: 'Studio 转化', icon: 'Coin', path: '/website/studio-conversion' },
        { key: 'studio-credit-amounts', title: '套餐 AI 点数', icon: 'Coin', path: '/marketing/studio/credit-amounts' },
        { key: 'credit-statistics', title: 'AI 点数收支', icon: 'Coin', path: '/ops/credit-statistics' },
        { key: 'ai-scenes', title: '场景与扣点', icon: 'Coin', path: '/ops/ai-scenes' },
        { key: 'ai-usage', title: '用量与成本', icon: 'Coin', path: '/ops/ai-usage' },
        { key: 'ai-models', title: '模型与供应商', icon: 'Coin', path: '/ops/ai-models' },
        { key: 'ai-prices', title: '成本价格', icon: 'Coin', path: '/ops/ai-prices' },
        { key: 'watchface-rules', title: '表盘生成规则', icon: 'Coin', path: '/ops/watchface-rules' },
      ] },
      { key: 'shared-resources', title: '公共资源', icon: 'FolderOpened', children: [
        { key: 'credits-overview', title: '综合运营总览', icon: 'Coin', path: '/ops/credits-overview' },
        { key: 'reward-rules', title: '跨产品奖励规则', icon: 'Coin', path: '/ops/reward-rules' },
        { key: 'reward-records', title: '奖励记录与审核', icon: 'Coin', path: '/ops/reward-records' },
        { key: 'watchface-assets', title: '表盘营销资产', icon: 'Picture', path: '/marketing/watchface-assets' },
        { key: 'companion-apps', title: 'Wristo 配套应用地址', icon: 'Link', path: '/marketing/companion-apps' },
      ] },
    ],
  },
  {
    key: 'content-production',
    title: '创作生产',
    icon: 'Brush',
    basePaths: ['/design', '/packaging', '/themes', '/data-type-options', '/color-type-options', '/system/template-variables'],
    children: [
      { key: 'design-management', title: '设计管理', icon: 'View', children: [
        { key: 'design-review', title: '设计审核', icon: 'View', path: '/packaging/design-review' },
        { key: 'designs', title: '设计列表', icon: 'Brush', path: '/products/designs' },
        { key: 'inspirations', title: '设计灵感', icon: 'MagicStick', path: '/design/inspirations' },
      ] },
      { key: 'asset-resources', title: '素材资源', icon: 'Collection', children: [
        { key: 'fonts-manage', title: '字体管理', icon: 'Document', path: '/design/fonts' },
        { key: 'icon-library', title: '图标字典', icon: 'Collection', path: '/design/icon-library' },
        { key: 'analog-assets', title: '指针表盘素材', icon: 'Compass', path: '/design/analog-assets' },
      ] },
      { key: 'data-styles', title: '数据与样式', icon: 'Grid', children: [
        { key: 'data-type-options', title: '数据项', icon: 'Grid', path: '/data-type-options' },
        { key: 'template-variables', title: '模板变量', icon: 'Files', path: '/system/template-variables' },
        { key: 'color-type-options', title: '颜色配置', icon: 'BrushFilled', path: '/color-type-options' },
      ] },
      { key: 'theme-system', title: '主题系统', icon: 'CollectionTag', children: [
        { key: 'theme-rules', title: '主题规则', icon: 'Notebook', path: '/themes/rules' },
        { key: 'theme-configs', title: '主题配置', icon: 'Setting', path: '/themes/configs' },
      ] },
      { key: 'build-release', title: '构建发布', icon: 'Box', children: [
        { key: 'packaging-logs', title: '打包记录', icon: 'DocumentChecked', path: '/packaging/packaging-logs' },
        { key: 'packaging-queue', title: '打包任务队列', icon: 'Box', path: '/packaging/packaging-queue' },
        { key: 'packaging-dead-queue', title: '死信队列', icon: 'Warning', path: '/packaging/packaging-dead-queue' },
      ] },
    ],
  },
  {
    key: 'users-transactions',
    title: '交易订单',
    icon: 'User',
    basePaths: ['/orders', '/merchant', '/website/subscription-plans'],
    children: [
      { key: 'orders-entitlements', title: '订单与权益', icon: 'CreditCard', children: [
        { key: 'history', title: '订单记录', icon: 'Document', path: '/orders/history' },
        { key: 'custom-watchface-orders', title: '定制订单', icon: 'EditPen', path: '/orders/custom' },
        { key: 'apple-transfers', title: 'Apple 购买迁移', icon: 'Switch', path: '/orders/apple-transfers' },
        { key: 'entitlement-grants', title: '赠送权益', icon: 'Key', path: '/orders/entitlement-grants' },
        { key: 'trial-records', title: '试用记录', icon: 'Tickets', path: '/orders/trials' },
      ] },
      { key: 'memberships-subscriptions', title: '会员与订阅', icon: 'CreditCard', children: [
        { key: 'subscription-plans', title: '订阅计划', icon: 'Notebook', path: '/website/subscription-plans' },
        { key: 'bundles', title: 'Bundle 管理', icon: 'Box', path: '/products/bundles' },
      ] },
      { key: 'after-sales-promotions', title: '售后与优惠', icon: 'Money', children: [
        { key: 'refund', title: '订单退款', icon: 'Money', path: '/orders/refund' },
        { key: 'paddle-refunds', title: 'Paddle 退款查询', icon: 'CreditCard', path: '/orders/paddle-refunds' },
        { key: 'discounts', title: '优惠管理', icon: 'Discount', path: '/orders/discounts' },
      ] },
      { key: 'merchant-settlement', title: '商家与结算', icon: 'OfficeBuilding', children: [
        { key: 'merchant', title: '商家管理', icon: 'OfficeBuilding', path: '/merchant' },
        { key: 'merchant-tools', title: '商家工具', icon: 'Tools', path: '/merchant/tools' },
        { key: 'merchant-payouts', title: '结算管理', icon: 'Money', path: '/merchant/payouts' },
      ] },
    ],
  },
  {
    key: 'user-center',
    title: '用户中心',
    icon: 'User',
    basePaths: ['/users', '/profile', '/account', '/marketing/user-profiles', '/marketing/segments', '/dashboard/users', '/dashboard/activations/user', '/ops/points-accounts', '/ops/points-ledger', '/tickets', '/contact-us', '/diagnostic-reports'],
    children: [
      { key: 'user-services', title: '用户服务', icon: 'User', children: [
        { key: 'user-management', title: '用户管理', icon: 'User', path: '/users/user-management' },
        { key: 'user-profiles', title: '用户画像', icon: 'Avatar', path: '/marketing/user-profiles' },
        { key: 'segments', title: '用户分群', icon: 'UserFilled', path: '/marketing/segments' },
        { key: 'change-user-email', title: '变更用户邮箱', icon: 'Message', path: '/users/user-management/change-email' },
        { key: 'email-preferences', title: '用户隐私', icon: 'Lock', path: '/users/email-preferences' },
        { key: 'points-accounts', title: '统一用户账户', icon: 'Coin', path: '/ops/points-accounts' },
        { key: 'points-ledger', title: '全平台收支流水', icon: 'Coin', path: '/ops/points-ledger' },
      ] },
      { key: 'user-insights', title: '用户分析', icon: 'DataBoard', children: [
        { key: 'dashboard-users', title: '用户统计', icon: 'User', path: '/dashboard/users' },
        { key: 'activation-user-detail', title: '邮箱激活详情', icon: 'User', path: '/dashboard/activations/user' },
      ] },
      { key: 'user-support', title: '用户支持', icon: 'ChatDotRound', children: [
        { key: 'diagnostic-reports', title: '用户错误日志上传', icon: 'Tickets', path: '/diagnostic-reports' },
        { key: 'tickets', title: '工单管理', icon: 'Tickets', path: '/tickets' },
        { key: 'contact-us', title: '用户反馈', icon: 'ChatDotRound', path: '/contact-us' },
      ] },
      { key: 'management-settings', title: '管理配置', icon: 'Setting', children: [
        { key: 'paddle-sync', title: 'Paddle 用户同步', icon: 'CreditCard', path: '/users/paddle-sync' },
        { key: 'role-management', title: '角色管理', icon: 'Key', path: '/users/role-management' },
        { key: 'dict', title: '字典管理', icon: 'Collection', path: '/users/dict' },
      ] },
      { key: 'profile', title: '个人资料', icon: 'Avatar', path: '/profile' },
    ],
  },
  {
    key: 'app-operations',
    title: '作品管理',
    icon: 'Grid',
    basePaths: ['/products', '/website/categories', '/website/tags', '/meter'],
    children: [
      { key: 'app-management', title: '应用管理', icon: 'Grid', children: [
        { key: 'products', title: '应用列表', icon: 'Grid', path: '/products' },
        { key: 'product-tags', title: '标签管理', icon: 'CollectionTag', path: '/website/tags' },
        { key: 'categories', title: '分类管理', icon: 'FolderOpened', path: '/website/categories' },
      ] },
      { key: 'content-operations', title: '内容运营', icon: 'Picture', children: [
        { key: 'app-daily-config', title: '每日一图配置', icon: 'Picture', path: '/products/app-daily/config' },
      ] },
      { key: 'garmin-ecosystem', title: 'Garmin 生态', icon: 'Monitor', children: [
        { key: 'garmin-push-messages', title: '佳明推送消息', icon: 'Bell', path: '/products/garmin-push-messages' },
        { key: 'garmin-devices', title: '佳明设备', icon: 'Monitor', path: '/products/garmin-devices' },
        { key: 'device-un-support', title: '未支持应用', icon: 'Warning', path: '/products/device-un-support' },
        { key: 'delete-from-garmin', title: '从佳明商城删除', icon: 'Delete', path: '/products/delete-from-garmin' },
      ] },
      { key: 'search-operations', title: '搜索运营', icon: 'Search', children: [
        { key: 'search-records-list', title: '搜索记录', icon: 'Document', path: '/products/search-records' },
        { key: 'final-search-keywords', title: '结果词', icon: 'Aim', path: '/products/final-search-keywords' },
        { key: 'product-keyword-candidates', title: '产品候选关键词', icon: 'Collection', path: '/products/product-keyword-candidates' },
        { key: 'product-keyword-scores', title: '评分表', icon: 'Histogram', path: '/products/product-keyword-scores' },
        { key: 'product-action-suggestions', title: '动作建议', icon: 'Compass', path: '/products/product-action-suggestions' },
        { key: 'search-keyword-pipeline', title: '动作流水线任务', icon: 'Operation', path: '/products/search-keyword-pipeline' },
        { key: 'watchface-search-admin', title: '搜索引擎管理', icon: 'Setting', path: '/products/watchface-search-admin' },
      ] },
      { key: 'app-monitoring', title: '应用监控', icon: 'Monitor', children: [
        { key: 'meter-score', title: '健康评分排行', icon: 'TrendCharts', path: '/meter/score' },
        { key: 'meter-app', title: '应用详情', icon: 'DataAnalysis', path: '/meter/app' },
        { key: 'meter-operation', title: '运维操作', icon: 'Operation', path: '/meter/operation' },
      ] },
    ],
  },
  {
    key: 'iwatch',
    title: 'Apple Watch',
    icon: 'Watch',
    basePaths: ['/iwatch'],
    children: [
      { key: 'iwatch-overview', title: '数据概览', icon: 'DataAnalysis', path: '/iwatch/overview' },
      { key: 'iwatch-content', title: 'Apple Watch 内容', icon: 'Watch', path: '/iwatch/content' },
      { key: 'iwatch-reviews', title: '新设计待验收', icon: 'DocumentChecked', path: '/iwatch/reviews' },
    ],
  },
  {
    key: 'games',
    title: '小游戏',
    icon: 'Trophy',
    basePaths: ['/games'],
    children: [
      { key: 'games-overview', title: '运营总览', icon: 'DataAnalysis', path: '/games/overview' },
      { key: 'games-manage', title: '游戏管理', icon: 'FolderOpened', path: '/games/manage' },
    ],
  },
  {
    key: 'utilities',
    title: '实用工具',
    icon: 'Tools',
    basePaths: ['/utilities'],
    children: [
      { key: 'utilities-overview', title: '运营总览', icon: 'DataAnalysis', path: '/utilities/overview' },
      { key: 'utilities-manage', title: '工具管理', icon: 'FolderOpened', path: '/utilities/manage' },
    ],
  },
  {
    key: 'platform-operations',
    title: '平台运维',
    icon: 'Tools',
    basePaths: ['/ops'],
    children: [
      { key: 'platform-versions', title: '平台版本', icon: 'Connection', path: '/ops/platform-versions' },
      { key: 'system-config', title: '系统配置', icon: 'Setting', path: '/ops/system-config' },
      { key: 'feature-switches', title: '功能开关', icon: 'Setting', path: '/ops/feature-switches' },
      { key: 'db-backups', title: '数据库备份', icon: 'Files', path: '/ops/db-backups' },
      { key: 's3-ops', title: 'S3 运维', icon: 'Cpu', path: '/ops/s3-ops' },
    ],
  },
]
