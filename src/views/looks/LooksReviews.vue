<template>
  <div class="looks-reviews">
    <div class="archive-note">穿搭社区已关闭。历史作品与评论仅供管理员查阅。
    </div>
    <ListSearchPanel>
      <div class="list-search-field">
        <span class="list-search-label">内容类型</span>
        <el-select v-model="type" aria-label="内容类型" style="width: 150px" @change="load(1)">
          <el-option value="posts" label="作品（图片 / 视频）" /><el-option value="comments" label="评论 / 回复" />
        </el-select>
      </div>
      <div class="list-search-field">
        <span class="list-search-label">审核方式</span>
        <el-select v-model="method" aria-label="审核方式" style="width: 150px" @change="changeMethod">
          <el-option value="all" label="全部方式" /><el-option value="auto" label="自动通过" /><el-option value="manual" label="人工审核" />
        </el-select>
      </div>
      <div class="list-search-field">
        <span class="list-search-label">发布者</span>
        <UserSelect v-model="publisherId" placeholder="搜索用户名或邮箱" aria-label="发布者" style="width: 260px" @change="load(1)" />
      </div>
      <div class="list-search-field">
        <span class="list-search-label">应用</span>
        <AppSearchSelect v-model="appId" aria-label="应用" width="260px" @change="load(1)" />
      </div>
      <template #query><el-button type="primary" :loading="loading" @click="load(1)">刷新</el-button></template>
    </ListSearchPanel>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-table v-loading="loading" :data="items" row-key="id" border empty-text="暂无内容">
      <TableActionColumn><template #default="{ row }"><el-button link type="primary" :disabled="loading" @click="openDetail(row)">查看详情</el-button></template></TableActionColumn>
      <el-table-column prop="id" label="ID" width="90" />
      <el-table-column v-if="type === 'posts'" label="图片 / 视频封面" width="150">
        <template #default="{ row }">
          <div v-loading="thumbnails[row.id]?.loading" class="list-preview">
            <img v-if="thumbnails[row.id]?.url" :src="thumbnails[row.id].url" :alt="row.media_type === 'video' ? '视频封面' : '作品图片'" @error="thumbnailFailed(row.id)" />
            <span v-else>{{ thumbnails[row.id]?.loading ? '加载中' : '暂无预览' }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="内容形式" width="110">
        <template #default="{ row }"><el-tag :type="type === 'posts' && row.media_type === 'video' ? 'warning' : 'info'">{{ type === 'comments' ? (row.parent_id != null ? '回复' : '评论') : (row.media_type === 'video' ? '视频' : '图片') }}</el-tag></template>
      </el-table-column>
      <el-table-column label="作者" min-width="160"><template #default="{ row }">{{ row.author_name || '用户' }} (#{{ row.user_id }})</template></el-table-column>
      <el-table-column label="内容" min-width="240" show-overflow-tooltip><template #default="{ row }">{{ row.body || row.caption || '无文字' }}</template></el-table-column>
      <el-table-column label="归档前状态" width="110"><template #default="{ row }">{{ stateLabel(row.pre_archive_state || row.state) }}</template></el-table-column>
      <el-table-column prop="created_at" label="提交时间 (UTC)" width="210" />
      <el-table-column label="审核方式" width="110"><template #default="{ row }">{{ methodLabel(row) }}</template></el-table-column>
      <el-table-column prop="reviewed_by" label="审核人 ID" width="110" />
      <el-table-column prop="reviewed_at" label="审核时间 (UTC)" width="210" />
    </el-table>
    <div class="pagination"><el-button :disabled="page <= 1 || loading" @click="load(page - 1)">上一页</el-button><span>第 {{ page }} 页</span><el-button :disabled="!hasMore || loading" @click="load(page + 1)">下一页</el-button></div>
    <el-dialog v-model="visible" title="穿搭归档详情" width="760px" destroy-on-close>
      <div v-loading="detailLoading">
        <el-alert v-if="detailError" :title="detailError" type="error" :closable="false" />
        <template v-if="current">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="作者">{{ current.author_name || '用户' }} (#{{ current.user_id }})</el-descriptions-item>
            <el-descriptions-item label="作品">#{{ current.post_id || current.id }} · 表盘 #{{ current.app_id || '—' }} · {{ current.device_name || '未提供设备' }}</el-descriptions-item>
            <el-descriptions-item label="作品文字"><div class="content-text">{{ current.post_caption || current.caption || '无文字' }}</div></el-descriptions-item>
            <template v-if="detailType === 'comments'">
              <el-descriptions-item label="作品状态">{{ stateLabel(current.post_state || '未知') }}</el-descriptions-item>
              <el-descriptions-item label="评论内容"><div class="content-text">{{ current.body }}</div></el-descriptions-item>
              <el-descriptions-item v-if="current.parent_id != null" label="回复的评论"><div class="content-text">#{{ current.parent_id }} · {{ current.parent_body || '内容已不存在' }}</div></el-descriptions-item>
            </template>
            <el-descriptions-item label="提交时间">{{ current.created_at }} UTC</el-descriptions-item>
            <el-descriptions-item label="归档前状态">{{ stateLabel(current.pre_archive_state || current.state) }}</el-descriptions-item>
            <el-descriptions-item label="审核方式">{{ methodLabel(current) }}</el-descriptions-item>
            <el-descriptions-item v-if="current.reviewed_at" label="审核时间">{{ current.reviewed_at }} UTC</el-descriptions-item>
            <el-descriptions-item v-if="current.reviewed_by != null" label="审核记录">管理员 #{{ current.reviewed_by }}</el-descriptions-item>
            <el-descriptions-item v-if="current.review_reason" label="审核说明"><div class="content-text">{{ current.review_reason }}</div></el-descriptions-item>
          </el-descriptions>
          <div v-loading="mediaLoading" class="preview">
            <el-alert v-if="mediaError" :title="mediaError" type="error" :closable="false" />
            <video v-if="videoUrl" :key="videoUrl" class="media" :src="videoUrl" :poster="imageUrl" controls preload="metadata" @error="mediaError = '视频无法播放，请重新打开详情重试。'" />
            <img v-else-if="imageUrl" class="media" :src="imageUrl" alt="归档作品" @error="mediaError = '图片加载失败，请重新打开详情重试。'" />
          </div>
        </template>
      </div>
      <template #footer>
        <el-button @click="visible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import UserSelect from '@/components/users/UserSelect.vue'
import AppSearchSelect from '@/components/common/AppSearchSelect.vue'
import ListSearchPanel from '@/components/common/ListSearchPanel.vue'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import { type LookReviewMethod, listLookReviews, getLookReview, getLookReviewMedia, type LookReview, type LookReviewType, type LookReviewState } from '@/api/looks'
const route = useRoute()
const publisherId = ref<number | undefined>(), appId = ref<number | undefined>()
const type = ref<LookReviewType>(route.query.type === 'comments' ? 'comments' : 'posts'), state = ref<LookReviewState>('archived'), detailType = ref<LookReviewType>('posts')
const items = ref<LookReview[]>([]), current = ref<LookReview | null>(null)
const page = ref(1), hasMore = ref(false), loading = ref(false), visible = ref(false)
const error = ref(''), detailError = ref(''), mediaError = ref('')
const detailLoading = ref(false), mediaLoading = ref(false), imageUrl = ref(''), videoUrl = ref('')
const thumbnails = ref<Record<number, { url: string; loading: boolean }>>({})
let thumbnailController: AbortController | undefined
let thumbnailObjectUrls: string[] = []
let listRevision = 0, detailRevision = 0
let mediaController: AbortController | undefined
let objectUrls: string[] = []
const stateLabel = (value: string) => ({ archived: '已归档', pending: '待审核', visible: '已通过', rejected: '已拒绝', unlisted: '已下架 / 隐藏', hidden: '举报隐藏', deleted: '已删除' }[value] || value)
const method = ref<LookReviewMethod>('all')
const methodLabel = (row: LookReview) => row.reviewed_by != null ? '人工审核' : row.reviewed_at ? '自动通过' : '未审核'
function changeMethod() {
  void load(1)
}
function releaseMedia() {
  mediaController?.abort(); mediaController = undefined
  objectUrls.forEach(url => URL.revokeObjectURL(url)); objectUrls = []
  imageUrl.value = ''; videoUrl.value = ''; mediaLoading.value = false
}
function releaseThumbnails() {
  thumbnailController?.abort(); thumbnailController = undefined
  thumbnailObjectUrls.forEach(url => URL.revokeObjectURL(url)); thumbnailObjectUrls = []
  thumbnails.value = {}
}
function thumbnailFailed(id: number) {
  if (thumbnails.value[id]) thumbnails.value[id] = { url: '', loading: false }
}
async function loadThumbnails(rows: LookReview[], revision: number) {
  const controller = new AbortController(); thumbnailController = controller
  await Promise.all(rows.map(async row => {
    thumbnails.value[row.id] = { url: '', loading: !!row.media_id }
    if (!row.media_id) return
    try {
      const blob = await getLookReviewMedia(row.media_id, true, controller.signal)
      if (controller.signal.aborted || revision !== listRevision) return
      const url = URL.createObjectURL(blob); thumbnailObjectUrls.push(url)
      thumbnails.value[row.id] = { url, loading: false }
    } catch {
      if (!controller.signal.aborted && revision === listRevision) thumbnailFailed(row.id)
    }
  }))
}
async function load(next = 1) {
  const revision = ++listRevision
  releaseThumbnails()
  loading.value = true; error.value = ''; items.value = []; hasMore.value = false
  try {
    const result = await listLookReviews(type.value, state.value, next, method.value, publisherId.value, appId.value)
    if (!result.data) throw new Error('Missing page')
    if (revision !== listRevision) return
    items.value = result.data.items; page.value = result.data.page; hasMore.value = result.data.hasMore
    if (type.value === 'posts') void loadThumbnails(items.value, revision)
  } catch { if (revision === listRevision) error.value = '列表加载失败，请刷新重试。' }
  finally { if (revision === listRevision) loading.value = false }
}
async function openDetail(row: LookReview) {
  const revision = ++detailRevision
  releaseMedia(); detailType.value = type.value
  visible.value = true; current.value = null; detailError.value = ''; mediaError.value = ''; detailLoading.value = true
  try {
    const result = await getLookReview(detailType.value, row.id)
    if (!result.data) throw new Error('Missing detail')
    if (revision !== detailRevision) return
    current.value = result.data
    await loadMedia(result.data, revision)
  } catch { if (revision === detailRevision) detailError.value = '详情加载失败，请关闭后重试。' }
  finally { if (revision === detailRevision) detailLoading.value = false }
}
async function loadMedia(review: LookReview, revision: number) {
  if (detailType.value !== 'posts') return
  if (!review.media_id) { mediaError.value = '作品缺少媒体，无法预览。'; return }
  const controller = new AbortController(); mediaController = controller; mediaLoading.value = true
  const fetchUrl = async (thumbnail: boolean) => {
    const blob = await getLookReviewMedia(review.media_id!, thumbnail, controller.signal)
    if (revision !== detailRevision || controller.signal.aborted) return ''
    const url = URL.createObjectURL(blob); objectUrls.push(url); return url
  }
  try {
    if (review.media_type === 'video') {
      const video = await fetchUrl(false)
      if (revision !== detailRevision) return
      videoUrl.value = video
      const thumbnail = await fetchUrl(true)
      if (revision === detailRevision) imageUrl.value = thumbnail
    } else {
      const url = await fetchUrl(false)
      if (revision === detailRevision) imageUrl.value = url
    }
  } catch { if (revision === detailRevision) mediaError.value = '媒体加载失败，请关闭后重试。' }
  finally { if (revision === detailRevision) mediaLoading.value = false }
}
watch(visible, value => { if (!value) { ++detailRevision; releaseMedia(); current.value = null; detailLoading.value = false } })
onBeforeUnmount(() => { ++listRevision; ++detailRevision; releaseMedia(); releaseThumbnails() })
watch(() => [route.query.type, route.query.state], () => {
  type.value = route.query.type === 'comments' ? 'comments' : 'posts'
  state.value = 'archived'
  method.value = 'all'
  publisherId.value = undefined
  appId.value = undefined
  void load(1)
})
onMounted(() => { void load() })
</script>

<style scoped>
.archive-note { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.looks-reviews { padding: 20px; }
.pagination { display: flex; align-items: center; justify-content: flex-end; gap: 12px; margin-top: 16px; }
.preview { margin: 16px 0; min-height: 20px; }
.media { display: block; max-width: 100%; max-height: 420px; margin: auto; }
.list-preview { width: 110px; height: 90px; display: flex; align-items: center; justify-content: center; background: var(--el-fill-color-light); border-radius: 6px; overflow: hidden; color: var(--el-text-color-secondary); font-size: 12px; }
.list-preview img { width: 100%; height: 100%; object-fit: contain; }
.content-text { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
