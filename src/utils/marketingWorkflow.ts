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
}
export function scheduledInstant(value: Date | null): string | null {
  if (!value) return null
  if (!Number.isFinite(value.getTime())) throw new Error('发送时间无效')
  return value.toISOString()
}
