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

// 请求拦截器
instance.interceptors.request.use(config => {
  const userStore = useUserStore()
  const token = userStore.token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截器
instance.interceptors.response.use(
  (response) => {
    if (response.config.responseType === 'blob' && response.data instanceof Blob
      && /^(image|video)\//.test(response.data.type)) return response.data
    const res: ApiResponse<any> = response.data
    if (res.code === BizErrorCode.SUCCESS) {
      return response.data // 返回原始 response
    } else {
      ElMessage.error(response.data.msg || 'http error')
      return Promise.reject(response.data)
    }
  },
  error => {
    if (axios.isCancel(error)) return Promise.reject(error)
    const status = error.response?.status
    if (status === 401) {
      const userStore = useUserStore()
      const sent = error.config?.headers?.Authorization
      if (sent !== (userStore.token ? `Bearer ${userStore.token}` : undefined)) return Promise.reject(error)
      userStore.token = ''
      userStore.userInfo = null
      ElMessage.error('登录已过期，请重新登录')
      redirectToSsoLogin('dashboard', 1000)
    } else if (status === 403) {
      ElMessage.error(error.response?.data?.msg || '当前账号无权限访问')
    } else {
      ElMessage.error(error.response?.data?.msg || 'http error')
    }
    return Promise.reject(error)
  }
)

export default instance
