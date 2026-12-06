import type { Asset, Design, Draft, WatchfaceInspection } from '@/api/iwatch'

export interface ImportDetails { id: string; seriesID: string; name: string; subtitle: string; story: string; accessPolicy: 'free' | 'pro' }
export function buildImportedDraft(draft: Draft, details: ImportDetails, inspection: WatchfaceInspection, pack: Asset, preview: Asset): Draft {
  if (!details.name.trim()) throw new Error('请填写款式名称')
  const next: Draft = JSON.parse(JSON.stringify(draft))
  const series = next.series.find(s => s.id === details.seriesID)
  if (!series) throw new Error('请选择所属系列')
  if (next.series.some(s => s.designs.some(d => d.id === details.id))) throw new Error('该款式已存在，请重新加载核对导入结果')
  const thirdParty = [...new Set(inspection.dependencies.filter(d => !d.system).map(d => `${d.name}（${d.bundleID}）`))]
  const design: Design = {
    id: details.id, name: details.name.trim(), subtitle: details.subtitle.trim(), story: details.story.trim(),
    kind: 'nativeTemplate', symbol: 'applewatch', timeColor: 'light',
    cms: { status: 'draft', accessPolicy: details.accessPolicy, rightsConfirmed: false, deviceVerified: false,
      reviewRequired: true, verificationNotes: '', packageAssetID: pack.id, previewAssetID: preview.id },
    package: { faceID: details.id, componentDependencies: inspection.dependencies },
    template: {
      baseFace: inspection.baseFace, color: inspection.color || 'default', style: 'imported',
      slots: inspection.dependencies.map(d => ({ position: d.position, component: `${d.name}（${d.bundleID}）` })),
      setup: [...(thirdParty.length ? [`请先安装组件所需 App：${thirdParty.join('、')}`] : []), '在 iPhone 上打开表盘文件并添加到 Apple Watch。', '在手表上检查组件显示与设备兼容性。']
    }
  }
  series.designs.push(design)
  return next
}
