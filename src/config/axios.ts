import axios from 'axios'
import { ElMessage } from 'element-plus'
import { BizErrorCode } from '@/constant/errorCode'
import type { ApiResponse } from '@/types/api'
import { useUserStore } from '@/store/user'
import { redirectToSsoLogin } from '@/utils/ssoRedirect'

const instance = axios.create({
  baseURL: '/api', // 走 vite 代理
  withCredentials: true,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

export function expireSession() {
  if (window.location.pathname.startsWith('/auth/')) return
  useUserStore().$reset()
  ElMessage.error('登录已过期，请重新登录')
  redirectToSsoLogin('dashboard', 1000)
}

// 请求拦截器
instance.interceptors.request.use(config => {
  const userStore = useUserStore()
  const token = userStore.token
  if (token && config.url !== '/public/sso/token') {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Ignore responses from an earlier login, including business errors returned with HTTP 200.
export function outdated(config?: { url?: string; headers?: { Authorization?: unknown } }) {
  if (!config || config.url === '/public/sso/token') return false
  const token = useUserStore().token
  return config.headers?.Authorization !== (token ? `Bearer ${token}` : undefined)
}

// 响应拦截器
instance.interceptors.response.use(
  (response) => {
    if (outdated(response.config)) throw new axios.CanceledError('Session changed')
    if (response.config.responseType === 'blob' && response.data instanceof Blob
      && response.data.type === 'application/vnd.apple.watchface'
      && /^\/admin\/v3\/apple-watch\/offers\/\d+\/versions\/\d+\/package$/.test(response.config.url || '')) return response.data
    if (response.config.responseType === 'blob' && response.data instanceof Blob
      && /^(image|video)\//.test(response.data.type)) return response.data
    const res: ApiResponse<any> = response.data
    if (res.code === BizErrorCode.SUCCESS) {
      return response.data // 返回原始 response
    } else {
      // The admin form presents this recipient in a separate confirmation dialog.
      if (res.code === 409 && response.config.url === '/admin/users/change/email' && res.data?.id) {
        return Promise.reject(res)
      }
      if (res.code === 401 || res.code === 3012) expireSession()
      else ElMessage.error(response.data.msg || 'http error')
      return Promise.reject(response.data)
    }
  },
  error => {
    if (axios.isCancel(error) || outdated(error.config)) return Promise.reject(error)
    const status = error.response?.status
    if (status === 401) {
      expireSession()
    } else if (status === 403) {
      ElMessage.error(error.response?.data?.msg || '当前账号无权限访问')
    } else {
      ElMessage.error(error.response?.data?.msg || 'http error')
    }
    return Promise.reject(error)
  }
)

export default instance
