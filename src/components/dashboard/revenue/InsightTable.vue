<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, Download, Search, Sort } from '@element-plus/icons-vue'
import { downloadCsv, selectionLimit as maximum, sortRows } from './format'
import type { Row, Sheet } from './format'

const props = defineProps<{
  sheet: Sheet
  prefix: string
  select?: boolean
  transfer?: boolean
  locked?: boolean
}>()
const emit = defineEmits<{ prepare: [ids: number[]] }>()
const term = ref('')
const only = ref(Boolean(props.select && props.sheet.filter && props.sheet.rows.some((item) => item.flag)))
const recent = ref(false)
const column = ref(-1)
const ascending = ref(false)
const page = ref(1)
const limit = 15
const selected = ref<number[]>([])
const results = computed(() => {
  const query = term.value.trim().toLowerCase()
  const matches = props.sheet.rows.filter(
    (row) =>
      (!only.value || row.flag) &&
      (!recent.value || row.recent) &&
      (!query || row.cells.some((cell) => [cell.text, cell.note].some((s) => s?.toLowerCase().includes(query)))),
  )
  return sortRows(matches, column.value, ascending.value)
})
const pages = computed(() => Math.max(1, Math.ceil(results.value.length / limit)))
const visible = computed(() => results.value.slice((page.value - 1) * limit, page.value * limit))
const selectable = computed(() => visible.value.filter((row) => row.selectable).map((row) => Number(row.id)))
const all = computed(() => !!selectable.value.length && selectable.value.every((id) => selected.value.includes(id)))
watch([term, only, recent], () => {
  page.value = 1
  selected.value = []
})

function togglePage() {
  const values = new Set(selected.value)
  for (const id of selectable.value) {
    if (all.value) values.delete(id)
    else if (values.size < maximum) values.add(id)
  }
  selected.value = [...values]
}

function disabled(row: Row) {
  return (
    props.locked || !row.selectable || (selected.value.length >= maximum && !selected.value.includes(Number(row.id)))
  )
}

function sort(index: number) {
  ascending.value = index === column.value ? !ascending.value : index === 0
  column.value = index
  page.value = 1
}

function clearFilters() {
  term.value = ''
  only.value = false
  recent.value = false
}

function download() {
  downloadCsv(props.prefix + '-' + props.sheet.title, props.sheet.headers, results.value)
}
</script>

<template>
  <section class="sheet" :aria-label="sheet.title">
    <div class="sheet-heading">
      <div>
        <h2>{{ sheet.title }}</h2>
        <p>{{ sheet.description }}</p>
      </div>
      <button class="action" type="button" :disabled="!results.length" @click="download"><Download />导出 CSV</button>
    </div>
    <details>
      <summary>查看统计口径与筛选规则</summary>
      <p>{{ sheet.rule }}</p>
    </details>
    <div class="tools">
      <label class="lookup">
        <Search />
        <input v-model="term" type="search" aria-label="搜索当前报表" placeholder="搜索当前报表" />
      </label>
      <label v-if="sheet.filter" class="filter"> <input v-model="only" type="checkbox" />{{ sheet.filter }} </label>
      <label v-if="sheet.recentFilter" class="filter">
        <input v-model="recent" type="checkbox" />{{ sheet.recentFilter }}
      </label>
      <button v-if="column !== -1" class="text-action" type="button" @click="sort(-1)">恢复默认排序</button>
      <div class="spacer" />
      <span class="muted">{{ results.length }} 条</span>
      <button
        v-if="select && transfer"
        type="button"
        class="action primary"
        :disabled="locked || !selected.length"
        @click="emit('prepare', selected)"
      >
        预填推荐池{{ selected.length ? '（' + selected.length + '）' : '' }}
      </button>
    </div>
    <div v-if="select" class="hint">
      <template v-if="transfer && locked">所选日期查询成功后可以预填推荐池。</template>
      <template v-else-if="transfer"
        >只可勾选新候选，最多 {{ maximum }} 款。跳转后核对推荐池，手动加入并保存草稿。</template
      >
      <template v-else>当前环境未启用推荐中心，无法预填。可导出候选供复核。</template>
    </div>
    <div v-if="visible.length" class="narrow-tools">
      <label v-if="select && transfer" class="filter">
        <input type="checkbox" :checked="all" :disabled="locked || !selectable.length" @change="togglePage" />全选本页
      </label>
      <select aria-label="排序指标" :value="column" @change="sort(Number(($event.target as HTMLSelectElement).value))">
        <option value="-1">默认排序</option>
        <option v-for="(header, i) in sheet.headers" :key="header" :value="i">{{ header }}</option>
      </select>
      <button v-if="column !== -1" type="button" class="text-action" @click="sort(column)">
        {{ ascending ? '升序 ↑' : '降序 ↓' }}
      </button>
    </div>
    <div v-if="visible.length" class="table-viewport" tabindex="0" role="region" :aria-label="sheet.title + '明细'">
      <table>
        <thead>
          <tr>
            <th
              v-for="(key, i) in sheet.headers"
              :key="key"
              :aria-sort="i === column ? (ascending ? 'ascending' : 'descending') : 'none'"
            >
              <div class="heading-cell">
                <input
                  v-if="i === 0 && select && transfer"
                  type="checkbox"
                  aria-label="全选本页可新增商品"
                  :checked="all"
                  :disabled="locked || !selectable.length"
                  @change="togglePage"
                />
                <button type="button" @click="sort(i)">
                  {{ key }}<span v-if="i === column">{{ ascending ? '↑' : '↓' }}</span
                  ><Sort v-else />
                </button>
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in visible" :key="row.id" :class="{ selected: selected.includes(Number(row.id)) }">
            <td v-for="(cell, i) in row.cells" :key="sheet.headers[i]" :data-label="sheet.headers[i]">
              <div class="cell">
                <input
                  v-if="i === 0 && select && transfer"
                  v-model="selected"
                  type="checkbox"
                  :aria-label="'选择 ' + row.id"
                  :value="row.id"
                  :disabled="disabled(row)"
                />
                <div
                  :class="{ 'with-note': !!cell.note && typeof cell.value === 'string', measured: cell.meter != null }"
                >
                  <span :class="cell.tone">{{ cell.text }}</span>
                  <small v-if="cell.note">{{ cell.note }}</small>
                  <div v-if="cell.meter != null" class="meter" aria-hidden="true">
                    <i :style="{ width: cell.meter + '%' }"></i>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty">
      <strong>{{ sheet.rows.length ? '没有符合当前筛选的结果' : sheet.empty }}</strong>
      <button v-if="term || only || recent" type="button" class="text-action" @click="clearFilters">清除筛选</button>
    </div>
    <div v-if="pages > 1" class="pager">
      <span>第 {{ page }} / {{ pages }} 页</span>
      <button type="button" class="action" aria-label="上一页" :disabled="page <= 1" @click="page--">
        <ArrowLeft />
      </button>
      <button type="button" class="action" aria-label="下一页" :disabled="page >= pages" @click="page++">
        <ArrowRight />
      </button>
    </div>
  </section>
</template>

<style scoped>
.sheet {
  min-width: 0;
}
.sheet-heading,
.tools,
.heading-cell,
.cell,
.lookup,
.filter,
.action,
.pager {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sheet-heading {
  justify-content: space-between;
  align-items: flex-start;
  gap: 14px;
}
h2 {
  font-size: 18px;
  margin: 0 0 6px;
  color: #163528;
}
p,
.muted,
.hint,
.pager {
  margin: 0;
  color: #576f63;
  font-size: 13px;
  line-height: 1.65;
}
details {
  font-size: 12px;
  margin-top: 10px;
}
summary {
  color: var(--accent);
  cursor: pointer;
  width: fit-content;
}
details p {
  margin-top: 8px;
  padding: 10px 14px;
  border-left: 3px solid #89b8a4;
  background: #f4f9f6;
}
button,
input {
  font: inherit;
}
button {
  border: 0;
  background: transparent;
  cursor: pointer;
}
.action {
  min-height: 34px;
  background: white;
  border: 1px solid #d5e0db;
  border-radius: 7px;
  color: #244336;
  padding: 0 11px;
  font-size: 13px;
  white-space: nowrap;
  font-weight: 550;
}
.action:hover:not(:disabled) {
  background: #f1f8f4;
  border-color: #8cb49e;
}
.action.primary {
  color: white;
  background: var(--accent);
  border-color: var(--accent);
}
.action.primary:hover:not(:disabled) {
  background: #075d3c;
}
button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.text-action {
  color: var(--accent);
  font-size: 12px;
  padding: 6px;
}
svg {
  width: 15px;
  height: 15px;
  flex: none;
}
.tools {
  gap: 12px;
  flex-wrap: wrap;
  padding: 18px 0 12px;
}
.spacer {
  flex: 1;
}
.lookup {
  border: 1px solid #d5e0db;
  border-radius: 7px;
  color: #708479;
  padding: 0 10px;
  width: min(220px, 100%);
}
.lookup:focus-within {
  border-color: var(--accent);
}
.lookup input {
  flex: 1;
  width: 100%;
  background: transparent;
  border: 0;
  outline: none;
  font-size: 13px;
  height: 32px;
  color: #263f35;
}
.filter {
  font-size: 13px;
  cursor: pointer;
  color: #425c51;
}
input[type='checkbox'] {
  appearance: auto;
  width: 15px;
  height: 15px;
  accent-color: var(--accent);
  margin: 0;
  cursor: pointer;
  flex: none;
}
input:disabled {
  cursor: not-allowed;
}
.hint {
  margin: -3px 0 12px;
  font-size: 12px;
}
.table-viewport {
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 9px;
  max-height: 680px;
}
table {
  border-spacing: 0;
  width: 100%;
  font-size: 13px;
  line-height: 1.45;
  color: #20372c;
}
th,
td {
  background: white;
  padding: 12px 11px;
  text-align: right;
  white-space: nowrap;
  border-bottom: 1px solid #edf1ef;
}
th {
  background: #f5f8f7;
  color: #52665c;
  font-weight: 600;
  position: sticky;
  top: 0;
  z-index: 2;
  font-size: 12px;
}
th:first-child,
td:first-child {
  position: sticky;
  left: 0;
  z-index: 1;
  text-align: left;
  border-right: 1px solid #e7eeea;
  white-space: normal;
  min-width: 150px;
  max-width: 290px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
th:first-child {
  z-index: 3;
}
th button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  font-weight: inherit;
  color: inherit;
  white-space: nowrap;
}
th button svg {
  width: 11px;
  height: 11px;
  opacity: 0.53;
}
th:not([aria-sort='none']) button,
th button:hover {
  color: var(--accent);
}
.cell,
.heading-cell {
  justify-content: flex-end;
  gap: 10px;
}
td:first-child .cell,
th:first-child .heading-cell {
  justify-content: flex-start;
}
tbody tr:last-child td {
  border-bottom: 0;
}
tbody tr:hover td,
tr.selected td {
  background: #f1f9f4;
}
.with-note {
  text-align: left;
  min-width: 115px;
  max-width: 255px;
  overflow-wrap: anywhere;
  white-space: normal;
}
small {
  display: block;
  font-size: 11px;
  margin-top: 3px;
  font-weight: 400;
  color: #60766a;
}
.good,
.neutral,
.warn {
  display: inline-block;
  padding: 3px 7px;
  border-radius: 5px;
  font-size: 12px;
}
.good {
  background: #e6f6ed;
  color: #07613d;
}
.neutral {
  background: #eef2f1;
  color: #50665c;
}
.warn {
  background: #fff2dc;
  color: #975407;
}
.measured {
  min-width: 65px;
  font-weight: 600;
}
.meter {
  height: 4px;
  background: #e7efea;
  border-radius: 5px;
  margin-top: 4px;
}
.meter i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #329b6c;
}
.pager {
  justify-content: end;
  margin-top: 14px;
}
.narrow-tools {
  display: none;
}
.empty {
  display: grid;
  place-items: center;
  gap: 12px;
  padding: 46px 16px;
  color: #677e72;
  background: #f8faf9;
  border-radius: 8px;
  text-align: center;
}
@media (max-width: 700px) {
  .sheet-heading {
    flex-wrap: wrap;
  }
  .tools {
    gap: 10px;
  }
  .lookup {
    width: 100%;
  }
  .spacer {
    display: none;
  }
  .muted {
    margin-left: auto;
  }
  .primary {
    justify-content: center;
    width: 100%;
  }
  .narrow-tools {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }
  .narrow-tools select {
    min-width: 0;
    flex: 1;
    font: inherit;
    font-size: 13px;
    color: #244336;
    background: white;
    border: 1px solid var(--line);
    border-radius: 6px;
    padding: 7px;
  }
  .table-viewport {
    max-height: none;
    border: 0;
    overflow: visible;
  }
  table,
  tbody {
    display: block;
  }
  thead {
    display: none;
  }
  tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border: 1px solid var(--line);
    border-radius: 9px;
    overflow: hidden;
    margin-bottom: 12px;
  }
  td,
  td:first-child {
    position: static;
    min-width: 0;
    max-width: none;
    padding: 9px 12px;
    text-align: left;
    border: 0;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  td:first-child {
    grid-column: 1/-1;
    background: #f4f8f6;
    font-size: 14px;
  }
  .with-note {
    min-width: 0;
    max-width: none;
  }
  td:not(:first-child)::before {
    content: attr(data-label);
    display: block;
    font-size: 11px;
    margin-bottom: 3px;
    color: #60766a;
  }
  .cell {
    justify-content: flex-start;
  }
  .cell > div {
    min-width: 0;
  }
  .cell > .measured {
    min-width: 60px;
  }
}
</style>
