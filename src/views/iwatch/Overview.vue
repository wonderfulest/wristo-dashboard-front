<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getWatchProducts, type WatchProductRow, getAppleWatchOverview, type AppleWatchOverview } from '@/api/iwatch'

const products = ref<WatchProductRow[]>([])
const search = ref('')
const applied = ref('')
const page = ref(1)
const summary = ref<AppleWatchOverview>()
const busy = ref(false)
const error = ref('')
const eventLabels: Record<string, string> = { file: '返回文件', redirect: '下载跳转', link: '签发链接', 'pro-link': 'Pro 下载授权' }
async function load(next = 1, name = search.value.trim()) {
  busy.value = true
  error.value = ''
  try {
    const [info, rows] = await Promise.all([getAppleWatchOverview(), getWatchProducts(name, next)])
    summary.value = info
    products.value = rows
    applied.value = name
    page.value = next
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    busy.value = false
  }
}
onMounted(load)
</script>

<template>
  <main v-loading="busy" class="watch-overview">
    <header><h2>Apple Watch 数据概览</h2><el-button :disabled="busy" @click="load()">刷新</el-button></header>
    <el-alert v-if="error" type="error" :title="error" :closable="false" />
    <template v-if="summary">
      <section>
        <RouterLink to="/iwatch/content"><el-statistic :title="'已发布 · V' + summary.publishedVersion" :value="summary.published" /></RouterLink>
        <RouterLink to="/iwatch/reviews"><el-statistic title="待设备验收" :value="summary.pending" /></RouterLink>
        <RouterLink to="/iwatch/content"><el-statistic title="草稿系列" :value="summary.series" /></RouterLink>
        <RouterLink to="/iwatch/content"><el-statistic title="运营素材" :value="summary.assets" /></RouterLink>
      </section>
      <el-card shadow="never">
        <header><h3>表盘产品</h3><RouterLink to="/iwatch/content">管理系列与发布</RouterLink></header>
        <form @submit.prevent="load()">
          <el-input v-model="search" maxlength="100" clearable placeholder="跨系列搜索名称或编号" />
          <el-button native-type="submit" :disabled="busy">查询</el-button>
        </form>
        <el-table :data="products" row-key="id" empty-text="没有符合条件的表盘">
          <el-table-column prop="id" label="编号" width="110" />
          <el-table-column prop="name" label="名称" min-width="160" />
          <el-table-column prop="seriesName" label="系列" min-width="140" />
          <el-table-column label="来源" width="140"><template #default="{ row }">{{ row.source === 'studio' ? 'Studio · V' + row.version : '运营目录' }}</template></el-table-column>
          <el-table-column label="权限" width="90"><template #default="{ row }">{{ row.policy === 'pro' ? 'Pro' : '免费' }}</template></el-table-column>
          <el-table-column label="设备验收" width="110"><template #default="{ row }">{{ row.verified ? '已验收' : '待验收' }}</template></el-table-column>
        </el-table>
        <footer>
          <el-button :disabled="busy || page === 1" @click="load(page - 1, applied)">上一页</el-button>
          第 {{ page }} 页
          <el-button :disabled="busy || products.length < 50" @click="load(page + 1, applied)">下一页</el-button>
        </footer>
      </el-card>
      <el-card shadow="never">
        <h3>订阅权益</h3>
        <el-tag :type="summary.iapEnabled ? 'success' : 'info'">{{ summary.iapEnabled ? '已开启内购' : '内购未开启' }}</el-tag>
        {{ summary.environment }} · 有效订阅交易链 {{ summary.activeChains }} 条
      </el-card>
      <el-card shadow="never">
        <h3>最近的表盘包下载请求</h3>
        <p>显示最近 50 次文件响应、跳转或链接签发。一次下载可能触发多条记录，实际安装结果由设备确认。</p>
        <el-table :data="summary.recent" empty-text="暂无下载请求">
          <el-table-column label="时间" width="205"><template #default="{ row }">{{ new Date(row.time).toLocaleString() }}</template></el-table-column>
          <el-table-column prop="filename" label="表盘文件" min-width="200" />
          <el-table-column label="操作" width="150"><template #default="{ row }">{{ eventLabels[row.event] || row.event }}</template></el-table-column>
        </el-table>
      </el-card>
    </template>
  </main>
</template>

<style scoped>
.watch-overview { display: grid; gap: 18px; padding: 22px; min-height: 220px; }
header { display: flex; justify-content: space-between; align-items: center; }
h2, h3 { margin: 0 0 12px; }
section { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; }
form, footer { display: flex; gap: 12px; align-items: center; margin: 12px 0; }
section a { text-decoration: none; border-radius: 10px; background: var(--el-bg-color); border: 1px solid var(--el-border-color-light); padding: 18px; }
a:hover { border-color: var(--el-color-primary); }
p { font-size: 14px; color: var(--el-text-color-secondary); }
</style>
