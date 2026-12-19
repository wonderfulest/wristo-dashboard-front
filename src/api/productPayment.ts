import instance from '@/config/axios'
import type { ApiResponse } from '@/types/common'

export const priceTiers = [0.99, 1.49, 1.99, 2.49, 2.99, 3.49, 3.99, 4.99, 5.99]
export interface Billing {
  paymentMethod: string
  price: number
  trialLasts: number
}
export interface PaymentConfig extends Billing {
  version: number
  designVersion: number
}

function path(uid: string) {
  if (!uid) throw new Error('商品缺少设计编号')
  return '/dsn/design/' + encodeURIComponent(uid) + '/payment'
}

function checked(response: ApiResponse<PaymentConfig>) {
  const config = response.data
  if (response.code !== 0 || !config || !Number.isInteger(config.version) || !Number.isInteger(config.designVersion)) {
    throw new Error(response.msg || '未获得有效的支付配置版本')
  }
  return config
}

export async function readPayment(uid: string) {
  return checked(await instance.get(path(uid)))
}

export async function savePayment(uid: string, before: PaymentConfig, next: Billing) {
  const { paymentMethod, price, trialLasts } = next
  if (paymentMethod === before.paymentMethod && price === before.price && trialLasts === before.trialLasts) return before
  if (paymentMethod !== 'free' && !priceTiers.includes(price)) throw new Error('请选择有效的美元价格档位')
  if (paymentMethod === 'garmin' && trialLasts !== 0) throw new Error('Garmin 官方支付不支持试用')
  if (!Number.isFinite(trialLasts) || (trialLasts < 0 && trialLasts !== -1) || trialLasts > 720) throw new Error('试用时长应为 -1 或 0 至 720 小时')
  return checked(await instance.put(path(uid), {
    paymentMethod, price, trialLasts, expectedVersion: before.version, expectedDesignVersion: before.designVersion,
  }))
}
