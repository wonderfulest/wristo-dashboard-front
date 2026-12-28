import { defineStore } from 'pinia'
import { logout as logoutApi } from '@/api/auth'
import { type UserInfo } from '@/types/api'

export const useUserStore = defineStore('user', {
  state: () => ({
    token: '',
    userInfo: null as UserInfo | null
  }),
  actions: {
    async logout() {
      const token = this.token
      try {
        await logoutApi()
      } catch {
        // Still clear this login if the server cannot be reached.
      }
      if (this.token !== token) return false
      this.$reset()
      return true
    },
    setUserInfo(userInfo: UserInfo) {
      this.userInfo = userInfo
    }
  },
  persist: {
    key: 'wristo-user',
    storage: localStorage
  }
}) 