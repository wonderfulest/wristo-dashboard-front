<template>
  <div class="tags-page">
    <div class="heading">
      <div>
        <h2>标签管理</h2>
        <p>标签用于描述表盘特征，与分类独立维护。每个表盘最多 8 个标签。</p>
      </div>
      <div>
        <el-button @click="generationVisible = true">百炼标签生成</el-button
        ><el-button type="primary" @click="editTag()">新增标签</el-button>
      </div>
    </div>
    <el-form inline @submit.prevent="search">
      <el-form-item
        ><el-input
          v-model.trim="query.keyword"
          aria-label="中英文名称或 slug"
          placeholder="搜索中文名、默认名称或 slug"
          clearable
          @keyup.enter="search"
      /></el-form-item>
      <el-form-item
        ><el-select
          v-model="query.tagGroup"
          aria-label="标签组"
          clearable
          placeholder="标签组"
          style="width: 160px"
          @change="search"
          ><el-option
            v-for="g in tagGroups"
            :key="g.value"
            :label="g.label"
            :value="g.value" /></el-select
      ></el-form-item>
      <el-form-item
        ><el-select
          v-model="query.status"
          aria-label="启停状态"
          clearable
          placeholder="启停状态"
          style="width: 120px"
          @change="search"
          ><el-option label="启用" :value="1" /><el-option
            label="停用"
            :value="0" /></el-select
      ></el-form-item>
      <el-form-item><el-button @click="search">查询</el-button></el-form-item>
    </el-form>
    <el-table v-loading="loading" :data="tags" row-key="id">
      <TableActionColumn><template #default="{ row }"
          ><el-button link type="primary" @click="editTag(row)">编辑</el-button
          ><el-button link type="primary" @click="viewProducts(row)"
            >关联表盘</el-button
          ><el-button link type="warning" @click="handleMergeTag(row)"
            >合并</el-button
          ></template
        ></TableActionColumn
      >
      <el-table-column prop="nameZh" label="中文名" min-width="120" />
      <el-table-column prop="name" label="默认名称" min-width="150" />
      <el-table-column prop="slug" label="Slug" min-width="150" />
      <el-table-column label="标签组" min-width="120"
        ><template #default="{ row }">{{
          tagGroups.find((g) => g.value === row.tagGroup)?.label || row.tagGroup
        }}</template></el-table-column
      >
      <el-table-column label="状态" width="80"
        ><template #default="{ row }"
          ><el-tag :type="row.status === 1 ? 'success' : 'info'">{{
            row.status === 1 ? "启用" : "停用"
          }}</el-tag></template
        ></el-table-column
      >
      <el-table-column label="全部关联数" width="110"
        ><template #default="{ row }">{{
          row.associatedCount ?? row.appCount ?? 0
        }}</template></el-table-column
      >

    </el-table>
    <p class="hint">
      全部关联数包含非公开表盘；前台数量按设备、地区和公开可见条件计算。「全部表盘」保留为系统浏览入口。
    </p>
    <el-pagination
      v-model:current-page="page"
      v-model:page-size="pageSize"
      :total="total"
      :page-sizes="[20, 50, 100]"
      layout="total, sizes, prev, pager, next"
      @current-change="fetchTags"
      @size-change="search"
    />

    <el-dialog
      v-model="editorVisible"
      :title="editingId ? '编辑标签' : '新增标签'"
      width="min(900px,95vw)"
      :close-on-click-modal="!busy"
      :close-on-press-escape="!busy"
      :show-close="!busy"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="120px"
        :disabled="saving"
      >
        <el-divider content-position="left">基本信息</el-divider>
        <el-form-item label="中文名"
          ><el-input v-model.trim="form.nameZh" maxlength="100"
        /></el-form-item>
        <el-form-item label="默认名称" prop="name"
          ><el-input v-model.trim="form.name" maxlength="100"
        /></el-form-item>
        <el-form-item label="Slug" prop="slug"
          ><el-input
            v-model.trim="form.slug"
            :disabled="!!editingId"
            maxlength="100"
        /></el-form-item>
        <el-form-item label="标签组" prop="tagGroup"
          ><el-select v-model="form.tagGroup"
            ><el-option
              v-for="g in tagGroups"
              :key="g.value"
              :label="g.label"
              :value="g.value" /></el-select
        ></el-form-item>
        <el-form-item label="启用"
          ><el-switch
            v-model="form.status"
            :active-value="1"
            :inactive-value="0"
        /></el-form-item>
        <el-form-item label="说明"
          ><el-input
            v-model="form.description"
            type="textarea"
            maxlength="255"
            show-word-limit
        /></el-form-item>
      </el-form>
      <template #footer
        ><el-button :disabled="busy" @click="editorVisible = false"
          >取消</el-button
        ><el-button
          type="primary"
          :loading="saving"
          :disabled="uploading"
          @click="save"
          >保存</el-button
        ></template
      >
    </el-dialog>
    <el-dialog v-model="generationVisible" title="百炼标签生成" width="95%"
      ><TagGeneration v-if="generationVisible"
    /></el-dialog>
    <el-dialog
      v-model="mergeDialogVisible"
      title="合并标签"
      width="600px"
      :close-on-click-modal="false"
      :show-close="!mergeSubmitting"
    >
      <el-form label-width="100px">
        <el-form-item label="来源标签"
          >{{ mergeSource?.nameZh || mergeSource?.name }}（{{
            mergeSource?.slug
          }}）</el-form-item
        >
        <el-form-item label="保留标签"
          ><el-select
            v-model="mergeTargetId"
            filterable
            remote
            clearable
            :remote-method="searchMergeTargets"
            :loading="mergeTargetsLoading"
            :disabled="mergeSubmitting"
            placeholder="搜索同组标签"
            ><el-option
              v-for="t in mergeTargets"
              :key="t.id"
              :value="t.id"
              :label="`${t.nameZh || t.name} (${t.slug})`" /></el-select
        ></el-form-item>
      </el-form>
      <el-alert
        title="迁移标签归属并去重，停用来源标签；分类归属保持不变。"
        type="warning"
        :closable="false"
      />
      <el-descriptions v-if="mergePreview" :column="1" border
        ><el-descriptions-item label="受影响表盘">{{
          mergePreview.affectedProductCount
        }}</el-descriptions-item
        ><el-descriptions-item label="重复关联">{{
          mergePreview.overlapProductCount
        }}</el-descriptions-item></el-descriptions
      >
      <template #footer
        ><el-button
          :disabled="mergeSubmitting"
          @click="mergeDialogVisible = false"
          >取消</el-button
        ><el-button
          :disabled="!mergeTargetId || mergeSubmitting"
          :loading="mergePreviewLoading"
          @click="handlePreviewMerge"
          >预览影响</el-button
        ><el-button
          type="warning"
          :disabled="
            !mergePreview || mergePreviewLoading
          "
          :loading="mergeSubmitting"
          @click="handleConfirmMerge"
          >确认合并</el-button
        ></template
      >
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import type { FormInstance, FormRules } from "element-plus";
import {
  fetchProductTagPage,
  createProductTag,
  updateProductTag,
  previewProductTagMerge,
  mergeProductTags,
} from "@/api/category";
import type {
  ProductTag,
  ProductTagMergePreview,
  ProductTagMutationPayload,
} from "@/types/category";
import TableActionColumn from '@/components/common/TableActionColumn.vue';
import TagGeneration from "@/components/tags/TagGeneration.vue";
const visualTagGroups = [
  { value: "display-type", label: "时间显示" },
  { value: "layout", label: "布局" },
  { value: "classic-retro", label: "经典复古" },
  { value: "tech-mechanical", label: "科技机械" },
  { value: "visual-style", label: "视觉风格" },
  { value: "nature-themes", label: "自然" },
  { value: "space-themes", label: "宇宙" },
  { value: "art-illustration", label: "艺术插画" },
  { value: "interests-themes", label: "兴趣主题" },
  { value: "seasons", label: "四季" },
  { value: "holidays", label: "节日" },
  { value: "color", label: "颜色" },
];

const tagGroups = [
  ...visualTagGroups,
  { value: "style", label: "风格" },
  { value: "function", label: "功能" },
  { value: "scene", label: "场景" },
  { value: "seasonal", label: "时令（历史分组）" },
  { value: "device", label: "设备" },
  { value: "meta", label: "运营" },
];

const router = useRouter();
const tags = ref<ProductTag[]>([]),
  loading = ref(false),
  page = ref(1),
  pageSize = ref(50),
  total = ref(0);
const query = ref<{
  keyword: string;
  tagGroup?: string;
  status?: number;
}>({ keyword: "" });
let listRequest = 0;
async function fetchTags() {
  const request = ++listRequest;
  loading.value = true;
  try {
    const r = await fetchProductTagPage({
      ...query.value,
      pageNum: page.value,
      pageSize: pageSize.value,
    });
    if (request === listRequest) {
      tags.value = r.data?.list || [];
      total.value = r.data?.total || 0;
    }
  } catch {
    ElMessage.error("获取标签失败");
  } finally {
    if (request === listRequest) loading.value = false;
  }
}
function search() {
  page.value = 1;
  void fetchTags();
}
const generationVisible = ref(false),
  editorVisible = ref(false),
  editingId = ref<number>(),
  saving = ref(false);
const formRef = ref<FormInstance>();
const emptyForm = (): ProductTagMutationPayload => ({
  name: "",
  nameZh: "",
  slug: "",
  tagGroup: "layout",
  sort: 0,
  status: 1,
  description: "",

});
const form = ref(emptyForm());
const uploading = ref(false);
const busy = computed(() => saving.value);
const rules: FormRules = {
  name: [{ required: true, message: "请输入默认名称", trigger: "blur" }],
  slug: [
    { required: true, message: "请输入 slug", trigger: "blur" },
    {
      pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      message: "仅支持小写字母、数字和连字符",
      trigger: "blur",
    },
  ],
  tagGroup: [{ required: true, message: "请选择标签组", trigger: "change" }],
};
function editTag(row?: ProductTag) {
  editingId.value = row?.id;
  form.value = row
    ? {
        name: row.name,
        nameZh: row.nameZh || "",
        slug: row.slug,
        tagGroup: row.tagGroup,
        sort: row.sort,
        status: row.status,
        description: row.description || "",

      }
    : emptyForm();
  editorVisible.value = true;
}
async function save() {
  if (busy.value || !(await formRef.value?.validate().catch(() => false)))
    return;
  saving.value = true;
  try {
    const payload = { ...form.value };
    if (editingId.value) await updateProductTag(editingId.value, payload);
    else await createProductTag(payload);
    editorVisible.value = false;
    ElMessage.success("标签已保存");
    await fetchTags();
  } catch {
    ElMessage.error("保存失败，请检查后重试");
  } finally {
    saving.value = false;
  }
}
function viewProducts(row: ProductTag) {
  void router.push({ path: "/products", query: { tagId: String(row.id) } });
}
const mergeDialogVisible = ref(false);
const mergeSource = ref<ProductTag>();
const mergeTargetId = ref<number>();
const mergeTargets = ref<ProductTag[]>([]);
const mergeTargetsLoading = ref(false);
const mergePreview = ref<ProductTagMergePreview>();
const mergePreviewLoading = ref(false);
const mergeSubmitting = ref(false);
let mergeSearchRequest = 0;
let mergePreviewRequest = 0;

watch(
  mergeTargetId,
  () => {
    mergePreviewRequest++;
    mergePreview.value = undefined;
    mergePreviewLoading.value = false;
  },
  { flush: "sync" },
);
watch(mergeDialogVisible, (visible) => {
  if (!visible) {
    mergeSearchRequest++;
    mergePreviewRequest++;
    mergePreview.value = undefined;
  }
});

const searchMergeTargets = async (keyword: string) => {
  if (!mergeSource.value) return;
  const request = ++mergeSearchRequest;
  const source = mergeSource.value;
  mergeTargetsLoading.value = true;
  try {
    const res = await fetchProductTagPage({
      pageNum: 1,
      pageSize: 50,
      keyword: keyword || undefined,
      tagGroup: source.tagGroup,
      status: 1,
    });
    if (request === mergeSearchRequest) {
      mergeTargets.value = (res.data?.list || []).filter(
        (tag) =>
          tag.id !== source.id &&
          tag.status === 1 &&
          tag.tagGroup === source.tagGroup,
      );
    }
  } catch {
    if (request === mergeSearchRequest) ElMessage.error("获取可合并标签失败");
  } finally {
    if (request === mergeSearchRequest) mergeTargetsLoading.value = false;
  }
};

const handleMergeTag = (row: ProductTag) => {
  mergePreviewRequest++;
  mergeSource.value = row;
  mergeTargetId.value = undefined;
  mergePreview.value = undefined;
  mergeTargets.value = [];
  mergePreviewLoading.value = false;
  mergeDialogVisible.value = true;
  void searchMergeTargets("");
};

const handlePreviewMerge = async () => {
  if (!mergeSource.value || !mergeTargetId.value || mergeSubmitting.value)
    return;
  const request = ++mergePreviewRequest;
  mergePreview.value = undefined;
  mergePreviewLoading.value = true;
  try {
    const res = await previewProductTagMerge(
      mergeSource.value.id,
      mergeTargetId.value,
    );
    if (request === mergePreviewRequest) mergePreview.value = res.data;
  } catch {
    if (request === mergePreviewRequest)
      ElMessage.error("获取合并预览失败，请重试");
  } finally {
    if (request === mergePreviewRequest) mergePreviewLoading.value = false;
  }
};

const handleConfirmMerge = async () => {
  const preview = mergePreview.value;
  if (!preview || mergeSubmitting.value || mergePreviewLoading.value) return;
  mergeSubmitting.value = true;
  try {
    await mergeProductTags(preview.source.id, {
      targetId: preview.target.id,
      confirmationToken: preview.confirmationToken,

    });
    ElMessage.success("标签已合并，来源标签已停用");
    mergeDialogVisible.value = false;
    await fetchTags();
  } catch {
    mergePreview.value = undefined;
    ElMessage.error("合并失败，请重新预览后重试");
  } finally {
    mergeSubmitting.value = false;
  }
};

onMounted(fetchTags);
</script>
<style scoped>
.tags-page {
  padding: 24px;
}
.heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.heading h2 {
  margin: 0 0 8px;
}
.heading p,
.hint {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.hint {
  margin: 12px;
}
small {
  display: block;
  color: var(--el-text-color-secondary);
}
.el-pagination {
  margin-top: 20px;
}
</style>
