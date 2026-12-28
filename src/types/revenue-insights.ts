export interface RevenueRules {
  minDimensionDownloads: number
  minCandidateDownloads: number
  minCandidateSingles: number
  minWeakDownloads: number
  minViews: number
  minMarketOrders: number
  minMarketApps: number
  highPriceCents: number
  minPairSupport: number
  minPairBuyers: number
  minLift: number
  minStyleBase: number
  minStyleGain: number
  recentSalesDays: number
  comparisonDays: number
}

interface Funnel {
  downloads: number
  singles: number
  memberships: number
  converted: number
  singleRate: number | null
  paidRate: number | null
}

interface Sales {
  units: number
  usdUnits: number
  earningsCents: number
}

export interface RevenueSummary extends Funnel, Sales {
  previousUnits: number
  typedDownloads: number
  styledUnits: number
  knownDeviceDownloads: number
  marketOrders: number
  highPriceRate: number | null
  averageEarningsCents: number | null
  screenedOut: number
  recentSingleRate: number | null
  recentHighPriceRate: number | null
  recentAverageEarningsCents: number | null
}

export interface BuyerCohort {
  scope: 'history' | 'period'
  buyers: number
  singleOnly: number
  memberOnly: number
  singleFirst: number
  memberFirst: number
  simultaneous: number
  repeats: number
  firstSingleThenSingle: number
  firstSingleThenMember: number
  mature7: number
  repeated7: number
  mature30: number
  repeated30: number
  mature90: number
  repeated90: number
  medianSeconds: number | null
  p75Seconds: number | null
  singleOrders: number
  memberOrders: number
  unidentified: number
  historyStart: string | null
}

export interface RevenueDimension extends Funnel, Sales {
  name: string
  merchantId: number | null
  sellingApps: number
  lowerBound: number | null
  sufficient: boolean
  leadingAppId: number | null
  leadingAppName: string | null
  leadingDownloads: number
  leadingConversions: number
  rateWithoutLeader: number | null
}

export interface Opportunity extends Funnel {
  appId: number
  priceCents: number
  name: string
  merchant: string
  category: string
  bound: number
  units: number
  recentUnits: number
  earningsCents: number
  inDraft: boolean
  inRelease: boolean
  recentDownloads: number
  recentSingles: number
  recentQualified: boolean
}

export interface RevenueCountry {
  code: string
  orders: number
  highPriceOrders: number
  distinctApps: number
  highPriceRate: number
  lowerBound: number
  averagePriceCents: number
  averageEarningsCents: number
  test: boolean
  recentOrders: number
  recentHigh: number
  recentTest: boolean
}

export interface RevenueStyle {
  name: string
  units: number
  previousUnits: number
  sellingApps: number
  earningsCents: number
  growth: number | null
  shareChange: number | null
  growing: boolean
  priorSellerUnits: number
  leadingAppId: number | null
  leadingAppName: string | null
  leadingUnits: number
}

export interface Combination {
  firstId: number
  firstName: string
  secondId: number
  secondName: string
  together: number
  recent: number
  sameCart: number
  firstBuyers: number
  secondBuyers: number
  buyers: number
  lift: number
  candidate: boolean
}

export interface Impression {
  appId: number
  name: string
  views: number
  clicks: number
  days: number
  units: number
  memberStarts: number
  iosViews: number
  wechatViews: number
  weak: boolean
  lowConversion: boolean
}

export interface RevenueInsights {
  from: string
  to: string
  previousFrom: string
  cohortFrom: string
  cohortTo: string
  timezone: string
  generatedAt: string
  rules: RevenueRules
  summary: RevenueSummary
  history: BuyerCohort
  period: BuyerCohort
  types: RevenueDimension[]
  categories: RevenueDimension[]
  devices: RevenueDimension[]
  developers: RevenueDimension[]
  recommendations: Opportunity[]
  lowConversion: Opportunity[]
  countries: RevenueCountry[]
  styles: RevenueStyle[]
  combinations: Combination[]
  home: {
    available: boolean
    canTransfer: boolean
    coverage: { days: number; firstDay: string | null; lastDay: string | null } | null
    views: number
    clicks: number
    flagged: number
    items: Impression[]
  }
}
