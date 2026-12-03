import type { CampaignPlanInput } from '../api/campaign-plan'

/** Validate and normalize the persisted schedule before enabling automatic delivery. */
export function campaignPlanPayload(form: CampaignPlanInput): CampaignPlanInput {
  if (!form.name.trim() || !Number.isSafeInteger(form.segmentId) || form.segmentId < 1 || !Number.isSafeInteger(form.emailTemplateId) || form.emailTemplateId < 1) throw new Error('请填写名称、分群与邮件模板')
  let variables: unknown
  try { variables = JSON.parse(form.variables || '{}') } catch { throw new Error('模板变量不是有效 JSON') }
  if (!variables || Array.isArray(variables) || typeof variables !== 'object') throw new Error('模板变量必须为 JSON 对象')
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.sendTime)) throw new Error('请选择有效发送时间')
  if (!['WEEKLY', 'MONTHLY'].includes(form.frequency)) throw new Error('请选择有效发送频率')
  if (!Number.isInteger(form.dayOfPeriod) || form.dayOfPeriod < 1 || form.dayOfPeriod > (form.frequency === 'WEEKLY' ? 7 : 28)) throw new Error('请选择有效发送日期')
  if (!form.timeZone.trim()) throw new Error('请输入有效 IANA 时区，例如 Asia/Shanghai')
  try { new Intl.DateTimeFormat('en', { timeZone: form.timeZone }).format() } catch { throw new Error('请输入有效 IANA 时区，例如 Asia/Shanghai') }
  if (form.productIds.some(id => !Number.isSafeInteger(id) || id < 1)) throw new Error('所选应用 ID 无效')
  return { name: form.name.trim(), segmentId: form.segmentId, emailTemplateId: form.emailTemplateId, variables: JSON.stringify(variables), productIds: [...new Set(form.productIds)], frequency: form.frequency, dayOfPeriod: form.dayOfPeriod, sendTime: form.sendTime, timeZone: form.timeZone, enabled: form.enabled }
}
