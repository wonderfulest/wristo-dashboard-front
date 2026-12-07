import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export interface TransferRequest {
  requestId: string
  environment: string
  originalTransactionId: string
  fromUserId: number
  toUserId: number
  expectedRevision: number
  reason: string
  verificationReference: string
  ownershipVerified: boolean
}
export interface TransferAudit extends Omit<TransferRequest, 'expectedRevision' | 'ownershipVerified'> {
  id: number
  fromEmail: string
  toEmail: string
  operatorId: number
  productId: string
  transactionId: string
  transferRevision: number
  createdAt: string
}
export interface TransferPreview {
  purchase: { environment: string; originalTransactionId: string; userId: number; productId: string; status: number; expiresAtMs: number; transferRevision: number }
  source: { id: number; email: string }
  destination: { id: number; email: string }
  history: TransferAudit[]
}
export const previewAppleTransfer = (environment: string, originalTransactionId: string, toUserId: number): Promise<ApiResponse<TransferPreview>> =>
  instance.get('/admin/apple-purchase-transfers/preview', { params: { environment, originalTransactionId, toUserId } })
export const transferApplePurchase = (request: TransferRequest): Promise<ApiResponse<TransferAudit>> =>
  instance.post('/admin/apple-purchase-transfers', request, { timeout: 90000 })
