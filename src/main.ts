import { installUserActivity } from './utils/userActivity'
import { createApp } from 'vue'
import 'element-plus/dist/index.css'
import './assets/styles/global.scss'
import './style.css'
import './assets/styles/credits.scss'
import { tableWidths } from './utils/tableWidths'
import App from './App.vue'
import router from './router'
import ElementPlus from 'element-plus'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

const app = createApp(App)
app.config.globalProperties.$tableWidths = tableWidths
const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(router)
app.use(ElementPlus)

app.mount('#app')



installUserActivity()
