<template>
  <el-tooltip
    placement="right"
    :disabled="!src"
    :show-after="120"
    :hide-after="0"
    :enterable="false"
    :teleported="true"
    :popper-style="{ padding: '8px', pointerEvents: 'none' }"
  >
    <img :src="src" loading="lazy" alt="" class="thumbnail" />
    <template #content>
      <img :src="src" alt="" class="enlarged" />
    </template>
  </el-tooltip>
</template>

<script setup lang="ts">
defineProps<{ src?: string }>()
</script>

<style scoped>
.thumbnail[src]:not([src='']) {
  cursor: zoom-in;
}
.enlarged {
  display: block;
  width: min(360px, 75vw);
  max-height: 75vh;
  object-fit: contain;
}
</style>
