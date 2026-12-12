<template>
  <RecordSummary
    :title="product.name"
    :identity="String(product.appId)"
    :image="product.garminImageUrl || product.heroFile?.url"
    :metrics="{
      下载量: product.download,
      购买量: product.purchase,
      价格: product.price == null ? '—' : '$' + product.price,
    }"
  >
    <template #actions>
      <router-link
        v-for="item in links"
        :key="item.path"
        :to="{ path: item.path, query: { appId: product.appId } }"
        target="_blank"
        rel="noopener"
        >{{ item.title }} ↗</router-link
      >
      <a
        v-if="product.garminStoreUrl && /^https?:\/\//i.test(product.garminStoreUrl)"
        :href="product.garminStoreUrl"
        target="_blank"
        rel="noopener noreferrer"
        >Garmin 商店 ↗</a
      >
    </template>
    <el-tabs
      @tab-change="
        (tab: string | number) => {
          if (tab === 'reviews' && !reviews) load()
        }
      "
    >
      <el-tab-pane label="表盘信息">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="设计 ID">{{ product.designId || '—' }}</el-descriptions-item>
          <el-descriptions-item label="创作者">{{ product.user?.username || '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{
            product.status === 1 ? '已上线' : product.status === 0 ? '已下线' : '未知'
          }}</el-descriptions-item>
          <el-descriptions-item label="上线时间">{{
            formatProductGoLive(product.lastGoLive, formatDate)
          }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{
            product.createdAt ? formatDate(product.createdAt) : '—'
          }}</el-descriptions-item>
          <el-descriptions-item label="试用时长">{{
            product.trialLasts === -1
              ? '永远不弹码'
              : product.trialLasts == null
                ? '—'
                : product.trialLasts + ' 小时'
          }}</el-descriptions-item>
          <el-descriptions-item label="分类">{{
            product.categories?.map((c) => c.nameI18n?.zh || c.name).join('、') || '未分类'
          }}</el-descriptions-item>
          <el-descriptions-item label="标签">{{
            product.tags?.map((t) => t.nameZh || t.name).join('、') || '—'
          }}</el-descriptions-item>
          <el-descriptions-item label="描述">{{ product.description || '—' }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>
      <el-tab-pane label="用户评价" name="reviews">
        <p v-if="loading">正在加载评价…</p>
        <el-button v-else-if="!reviews" @click="load">加载失败，重试</el-button>
        <el-empty v-else-if="!reviews.length" description="暂无评价" />
        <article v-for="r in reviews" :key="r.id">
          <strong>{{ r.userNickname || r.userName || '用户' }} · {{ r.rating }} 分</strong>
          <p>{{ r.comment || '未填写评论' }}</p>
          <p v-if="r.adminReply">回复 · {{ r.adminReply }}</p>
        </article>
      </el-tab-pane>
    </el-tabs>
  </RecordSummary>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import RecordSummary from '@/components/common/RecordSummary.vue'
import type { Product, ProductReviewVO } from '@/types/product'
import { getProductReviews } from '@/api/products'
import { formatDate } from '@/utils/date'
import { formatProductGoLive } from '../productDisplay.mjs'
const props = defineProps<{ product: Product }>()
const links = [
  { path: '/orders/history', title: '订单记录' },
  { path: '/packaging/packaging-logs', title: '打包记录' },
  { path: '/meter/app', title: '应用健康' },
]
const reviews = ref<ProductReviewVO[]>(),
  loading = ref(false)
async function load() {
  if (loading.value) return
  loading.value = true
  try {
    const res = await getProductReviews(props.product.appId)
    if (res.code === 0 && Array.isArray(res.data)) reviews.value = res.data
  } catch {
    reviews.value = undefined
  } finally {
    loading.value = false
  }
}
</script>
<style scoped>
article {
  border-bottom: 1px solid var(--line);
  padding: 14px 0;
  overflow-wrap: anywhere;
}
</style>
