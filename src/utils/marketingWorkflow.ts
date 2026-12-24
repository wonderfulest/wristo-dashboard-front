/** Invalidate in-flight reads immediately, including during the debounce window. */
export function latestRequest() {
  let version = 0
  return {
    invalidate: () => ++version,
    current: (token: number) => token === version,
  }
}
export function validateMail(
  subject: string,
  contentHtml: string,
  variables: string,
) {
  if (!subject.trim() || !contentHtml.trim())
    throw new Error('请填写邮件主题和 HTML 内容')
  const value = JSON.parse(variables || '{}')
  if (!value || Array.isArray(value) || typeof value !== 'object')
    throw new Error('模板变量必须是 JSON 对象')
  if (!campaignType(variables)) throw new Error('活动类型无效')
}
export function scheduledInstant(value: Date | null): string | null {
  if (!value) return null
  if (!Number.isFinite(value.getTime())) throw new Error('发送时间无效')
  return value.toISOString()
}

export const campaignTypes = {
  MARKETING: '营销推广',
  CREATOR_INVITATION: '达人合作邀约',
} as const
export type CampaignType = keyof typeof campaignTypes

export function campaignType(raw?: string): CampaignType | undefined {
  try {
    const vars = JSON.parse(raw || '{}')
    if (!vars || typeof vars !== 'object' || Array.isArray(vars)) return
    if (!('_campaignType' in vars)) return 'MARKETING'
    if (vars._campaignType === 'MARKETING' || vars._campaignType === 'CREATOR_INVITATION')
      return vars._campaignType
  } catch {
    return undefined
  }
}

export function changeCampaignType(raw: string, type: CampaignType) {
  const vars = JSON.parse(raw || '{}')
  if (!vars || typeof vars !== 'object' || Array.isArray(vars))
    throw new Error('请先修正邮件变量')
  return JSON.stringify({ ...vars, _campaignType: type })
}

// Activation reads the persisted draft. Editor defaults can replace its null fields.
export function preflightPayload<T>(snapshot: string, savedSnapshot: string, saved?: T): T {
  return saved !== undefined && snapshot === savedSnapshot
    ? saved
    : JSON.parse(snapshot)
}
