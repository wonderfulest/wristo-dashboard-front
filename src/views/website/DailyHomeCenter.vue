<template>
  <main v-loading="busy" :class="{ compactHome: tab==='preview' }">
    <header>
      <div>
        <div class="line">
          <h2>首页推荐中心</h2>
          <el-tag v-if="tab === 'preview' && !draftPreview" type="success" round>每日快照</el-tag>
          <el-tag v-else type="warning" round>草稿 V{{ revision }}</el-tag>
          <el-tooltip
            content="iOS、Android 和国际站共用每日快照，国际站仅展示横幅、精选和发现。小程序与国内站共用另一份快照。实际展示受机型、上架状态和安装链接限制。"
          >
            <el-icon><QuestionFilled /></el-icon>
          </el-tooltip>
        </div>
        <small>当前发布 {{ history[0]?.version || '无' }} · {{ status }}</small>
      </div>
      <div class="line">
        <el-switch v-if="tab === 'preview' || tab === 'pool'" v-model="showAuthors" active-text="显示作者" />
        <HomeCacheManager :clearing="clearingRails" @clear-home="clearRails" />
        <template v-if="tab === 'preview'">
          <el-tag v-if="dirty" type="warning">未保存</el-tag>
          <el-button type="primary" :disabled="!canSaveDaily" :icon="DocumentChecked" @click="saveDaily">保存</el-button>
        </template>
        <template v-else>
        <el-button
          :disabled="!ready"
          :icon="View"
          @click="showDraft"
        >
          预览草稿
        </el-button>
        <el-button :disabled="!ready" :icon="DocumentChecked" @click="save(false)">保存草稿</el-button>
        <el-button type="primary" :disabled="!ready" @click="save(true)">发布配置</el-button>
        </template>
      </div>
    </header>
    <el-alert v-if="!ready" title="推荐服务未启用或读取失败，原首页继续工作" type="warning" :closable="false" />
    <el-tabs v-else v-model="tab" :before-leave="beforeTab">
      <el-tab-pane label="首页推荐" name="preview">
        <div class="bar scope">
          <el-select class="channel" :model-value="platform" @update:model-value="changeScope('platform', $event)">
            <el-option :label="platforms.ios" value="ios" />
            <el-option :label="platforms.wechat" value="wechat" />
          </el-select>
          <el-select filterable :model-value="device" @update:model-value="changeScope('device', $event)">
            <el-option v-for="(v, k) in models" :key="k" :label="v || '未选型号'" :value="Number(k)" />
          </el-select>
          <el-date-picker :model-value="day" @update:model-value="changeScope('day', $event)" value-format="YYYY-MM-DD" :clearable="false" />
          <el-button :disabled="busy" @click="reloadDay">{{ draftPreview ? '返回首页推荐' : '刷新' }}</el-button>
        </div>
        <template v-if="week && !draftPreview">
          <div class="week">
            <button v-for="(date,i) in dates" :key="date" :class="{ selected: date === day }"
              :disabled="busy" @click="changeScope('day',date)">
              {{ date === week.today ? '今天' : '周' + '一二三四五六日'[i] }}　<b>{{ date.slice(5).replace('-', '/') }}</b>
              <small :class="{ complete: week.days[date] === targetCount }">
                {{ week.days[date] === targetCount ? '已完成' : date in week.days ? '待补齐' : '未生成' }}
                {{ week.days[date] || 0 }}/{{ targetCount }}
              </small>
            </button>
          </div>
          <div class="line summary">
            <el-button link type="primary" @click="changeScope('day',week.today)">回到今天</el-button>
            <small>{{ week.generate ? '北京时间 · 自动生成今天至未来 3 天的完整列表' : '已暂停生成' }}</small>
            <small v-if="result">初筛 {{ result.eligible }} · 入选 {{ cards.length }} · 昨日重复 {{ cards.filter(c=>result?.ages[c.appId]===1).length }}</small>
            <small v-if="result?.editable">拖动表盘可调整栏内顺序</small>
            <el-button v-if="result?.editable" class="push" type="primary" plain :disabled="busy || filled"
              @click="fillGaps">一键补齐</el-button>
            <el-button :class="{ push: !result?.editable }" type="primary" :disabled="busy || dirty || !week.generate || day < week.today || filled"
              @click="generateDay">{{ filled ? '已全部生成' : '生成全部分类' }}</el-button>
          </div>
          <el-empty v-if="!result && !(day in week.days)" description="当天暂无快照" />
        </template>
        <p v-if="draftPreview">配置草稿预览，尚未生效。</p>
        <template v-if="result">
          <el-alert v-if="!draftPreview && !result.editable" type="info" :closable="false"
            title="当前快照只读。历史日期或未启用发布、同步的平台不可编辑。" />
          <el-alert v-if="removals.length" type="warning" :closable="false">
            <template #title>待移除 {{ removals.length }} 个应用，保存后当前快照立即更新。移出官方精选池将同时清除今天及以后的所有已排推荐。</template>
            <div v-for="item in removals" :key="item.appId">
              {{ item.name }}（{{ item.appId }}） · {{ item.pool ? '移出「' + item.pool + '」' : '移出当天推荐' }}
            </div>
          </el-alert>
          <div class="overview">
            <section v-for="s in previewRows" :key="s.key" class="rail">
              <div class="rail-name">
                <b>{{ rowTitle(s.key) }}</b>
                <small :class="{ short: s.products.length < target(s.key) }">{{ s.products.length }} / {{ target(s.key) }}</small>
              </div>
              <Draggable class="faces" :model-value="s.products" item-key="appId" :animation="150"
                :disabled="busy || !result.editable || !result.choices[s.key] || s.products.length < 2"
                ghost-class="drag-ghost" @update:model-value="reorderRow(s, $event)">
                <template #item="{ element: card, index }">
                  <button type="button" class="face"
                    :class="{ changed: currentOrder[s.key] && result.base?.[s.key]?.[index] !== card.appId }"
                    :title="card.name + ' · ' + card.appId" @click="openCard(s,index)">
                    <img :src="imageOf(card)" :alt="card.name || String(card.appId)" />
                    <span v-if="showAuthors" class="face-author" :title="authors[card.appId]">{{ authors[card.appId] || '…' }}</span>
                  </button>
                </template>
                <template #footer>
                  <template v-for="i in Math.max(0,target(s.key)-s.products.length)" :key="'gap'+i">
                    <button v-if="result.editable && result.choices[s.key]" type="button" class="gap add-slot"
                      :disabled="busy" :aria-label="rowTitle(s.key)+'新增应用'" @click="openCard(s,s.products.length)">＋新增</button>
                    <span v-else class="gap">缺</span>
                  </template>
                </template>
              </Draggable>
              <div v-if="result.editable && result.choices[s.key]">
                <el-button link type="primary" @click="replaceRow(s)">换一批</el-button>
                <el-button v-if="currentOrder[s.key]" link @click="undoRow(s.key)">撤销本栏</el-button>
                <el-button v-else link @click="setRow(s.key, [])">恢复自动</el-button>
              </div>
            </section>
          </div>
          <el-dialog v-model="editorOpen" width="min(680px, 94vw)" :title="result.editable ? (editing?.card ? '编辑单个应用' : '新增应用') : '查看应用'" append-to-body>
            <template v-if="editing">
              <div v-if="editing.card" class="line">
                <img class="portrait" :src="imageOf(editing.card)" />
                <div><b>{{ editing.card.name }} · {{ editing.card.appId }}</b>
                  <small class="card-author">作者：{{ editing.info[editing.card.appId]?.authorName || '—' }}</small>
                  <small>{{ day }} · {{ rowTitle(editing.row.key) }} · 第 {{ editing.index+1 }} 位</small>
                  <small>{{ reason(editing.row.key,editing.card.appId) }} · {{ result.ages[editing.card.appId] ? result.ages[editing.card.appId] + ' 天前入选' : '近七天未入选' }}</small>
                  <div class="app-title editor-links">
                    <a :href="`https://studio.wristo.io/faces/${editing.card.appId}?section=listing`"
                       target="_blank" rel="noopener noreferrer">Studio 编辑 ↗</a>
                    <a v-if="storeLink" :href="storeLink" target="_blank" rel="noopener noreferrer">Connect IQ 商店 ↗</a>
                    <span v-else>暂无 Connect IQ 商店链接</span>
                  </div>
                </div>
              </div>
              <div v-else>{{ day }} · {{ rowTitle(editing.row.key) }} · 第 {{ editing.index+1 }} 位</div>
              <el-image v-if="editing.card && editing.row.key==='banner'" :src="editing.card.bannerImageUrl" fit="contain" />
              <template v-if="result.editable">
                <el-divider />
                <div class="line"><b>{{ editing.card ? '替换应用' : '选择应用' }}</b>
                  <el-button class="push" link type="primary" @click="editorOpen=false; specify(editing.row,editing.index)">指定 ID</el-button>
                  <el-button link type="primary"  :disabled="!editing.ids.length" @click="swap()">{{ editing.card ? '换一个' : '自动补位' }}</el-button>
                </div>
                <div class="candidates">
                  <button v-for="id in editing.ids" :key="id" @click="swap(id)" :title="editing.info[id]?.name">
                    <img v-if="editing.info[id]?.image" :src="editing.info[id].image" />{{ id }}
                    <small class="card-author" :title="editing.info[id]?.authorName">{{ editing.info[id]?.authorName || '—' }}</small>
                  </button>
                  <small v-if="!editing.ids.length">暂无可选应用</small>
                </div>
                <template v-if="editing.card">
                  <el-divider />
                  <b>移出推荐</b>
                  <p>移出当天推荐仅影响所选日期、平台和机型。移出官方精选池会在保存后清除所有平台和机型从今天起已排好的推荐。</p>
                  <el-space wrap>
                    <el-button type="danger" :loading="busy" @click="removeCard()">移出当天推荐</el-button>
                    <el-button v-if="result?.featured?.includes(editing.card.appId) || cfg.entries.some(e => e.pool === '官方精选' && e.appId === editing?.card?.appId)"
                      type="danger" plain :disabled="busy" @click="removeCard('官方精选')">同时移出官方精选池</el-button>
                  </el-space>
                </template>
              </template>
            </template>
          </el-dialog>
        </template>
      </el-tab-pane>
      <el-tab-pane label="推荐产品池" name="pool">
        <p>
          首页所有栏目仅展示推荐池内的产品，不足时不从池外补位。每日指定池栏目从指定池选品，自动栏目使用所有适用池。点击「查看更多」后保持原排序。
        </p>
        <div class="bar">
          <el-select v-model="pool" filterable allow-create default-first-option placeholder="选择或新建池">
            <el-option v-for="p in pools" :key="p" :value="p" />
          </el-select>
          <el-input v-model="query" clearable :prefix-icon="Search" placeholder="搜索池内名称或 App ID" />
          <el-select v-model="channel" placeholder="不限平台" clearable>
            <el-option v-for="(v, k) in platforms" :key="k" :value="k" :label="v" />
          </el-select>
          <el-select v-model="state" placeholder="全部状态" clearable style="width: 120px">
            <el-option label="启用" value="on" />
            <el-option label="暂停" value="off" />
          </el-select>
          <el-button
            class="push"
            :icon="CircleClose"
            @click="() => { blockText = excluded; panel = '全局禁推' }"
          >
            全局禁推
          </el-button>
          <el-button type="primary" :icon="Plus" @click="panel = '添加应用'">添加应用</el-button>
        </div>
        <ListToolbar
          :preferences="prefs"
          title="应用"
          :total="filtered.length"
          :columns="columns"
          :loading="checking"
          :filters="{}"
          :allow-save="false"
          @refresh="refresh++"
        >
          <el-button
            v-if="selected.length"
            type="primary"
            text
            @click="() => { batch = {}; panel = '批量设置' }"
          >
            批量设置 ({{ selected.length }})
          </el-button>
          <el-button v-if="channel || state || query" text @click="resetFilters">清空筛选</el-button>
        </ListToolbar>
        <el-table
          :data="pageItems"
          :size="prefs.density"
          row-key="appId"
          max-height="max(380px,calc(100vh - 390px))"
          @selection-change="selected = $event"
          empty-text="暂无匹配应用"
        >
          <TableActionColumn>
            <template #default="{ row }">
              <el-button link type="primary" @click="edit(row)">编辑</el-button>
              <el-popconfirm
                width="290"
                title="从当前池移出并保存整份草稿？其他修改也会一起保存，发布后才生效。"
                confirm-button-text="移出并保存"
                @confirm="save(false, 0, row)"
              >
                <template #reference><el-button link :icon="Delete" type="danger">移出</el-button></template>
              </el-popconfirm>
            </template>
          </TableActionColumn>
          <el-table-column type="selection" width="44" fixed />
          <el-table-column label="应用名称 / ID" min-width="238" fixed>
            <template #default="{ row }">
              <div class="identity">
                <HomeImagePreview v-if="details[row.appId]?.image" :src="details[row.appId].image" />
                <div>
                  <div class="app-title">
                    <button class="app-name" type="button" title="编辑应用" @click="edit(row)">{{ details[row.appId]?.name || (details[row.appId] ? '未命名应用' : checked ? '未获取到应用信息' : '待核验') }}</button>
                    <a
                      :href="`https://studio.wristo.io/faces/${row.appId}?section=listing`"
                      target="_blank"
                      rel="noopener noreferrer"
                      @click.stop
                    >Studio 编辑</a>
                  </div>
                  <small>
                    {{ row.appId }}
                    <template v-if="details[row.appId] && !details[row.appId].reason">
                      · {{ details[row.appId].ios ? 'iOS / Android 可用' : '无有效商店链接' }} ·
                      {{ details[row.appId].banner ? '有横幅' : '无横幅' }}
                    </template>
                  </small>
                  <small v-if="details[row.appId]?.reason" class="screening-reason">
                    {{ details[row.appId].reason }}
                  </small>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column v-if="showAuthors" label="作者" min-width="120" show-overflow-tooltip>
            <template #default="{ row }">{{ details[row.appId]?.authorName || authors[row.appId] || '…' }}</template>
          </el-table-column>
          <el-table-column v-if="visible('权重')" label="权重" width="112">
            <template #default="{ row }">
              <el-input-number v-model="row.weight" :min="1" :max="100" controls-position="right" />
            </template>
          </el-table-column>
          <el-table-column v-if="visible('平台 / 型号')" label="平台 / 型号" min-width="155" show-overflow-tooltip>
            <template #default="{ row }">
              {{ platformLabel(row.platform) }}
              <small>{{ modelNames(row.devices) }}</small>
            </template>
          </el-table-column>
          <el-table-column v-if="visible('推荐日期')" label="推荐日期" min-width="132">
            <template #default="{ row }">
              <template v-if="row.start || row.end">
                {{ row.start || '不限开始' }}
                <small>至 {{ row.end || '不限结束' }}</small>
              </template>
              <template v-else>长期有效</template>
            </template>
          </el-table-column>
          <el-table-column v-if="visible('冷却期')" label="冷却期" width="84">
            <template #default="{ row }">{{ row.cooldown }} 天</template>
          </el-table-column>
          <el-table-column v-if="visible('风格 / 备注')" label="风格 / 备注" min-width="115" show-overflow-tooltip>
            <template #default="{ row }">
              <el-tag v-if="row.style">{{ row.style }}</el-tag>
              <small>{{ row.note || (!row.style ? '—' : '') }}</small>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-switch v-model="row.paused" :active-value="false" :inactive-value="true" />
              {{ row.paused ? '暂停' : '启用' }}
            </template>
          </el-table-column>
        </el-table>
        <footer>
          <small>已选 {{ selected.length }} 款 · 池内共 {{ items.length }} 款</small>
          <el-pagination
            background
            v-model:current-page="page"
            :total="filtered.length"
            :page-size="50"
            layout="prev,pager,next"
          />
        </footer>
      </el-tab-pane>
      <el-tab-pane label="视觉搜索与分类" name="visual" lazy>
        <VisualCatalog
          v-if="tab === 'visual'"
          v-model:diversity="cfg.visualDiversity"
          v-model:personal="cfg.visualPersonalization"
          :pool="pool"
          :ids="items.map(e => e.appId)"
          @add="add(String($event))"
        />
      </el-tab-pane>
      <el-tab-pane label="栏目与型号" name="sections">
        <h3>栏目顺序</h3>
        <p>按顺序分配候选并去重。横幅只使用 HTTPS 图片。原有榜单与分类继续独立加载。</p>
        <el-table :data="cfg.sections" empty-text="暂无配置">
          <TableActionColumn>
              <template #default="{ $index: i }">
              <el-button :disabled="!i" @click="cfg.sections.splice(i - 1, 0, ...cfg.sections.splice(i, 1))">
                上移
              </el-button>
              <el-button link type="danger" @click="cfg.sections.splice(i, 1)">删除</el-button>
            </template>
          </TableActionColumn>
          <el-table-column type="index" width="50" />
          <el-table-column label="启用" min-width="78">
            <template #default="{ row: s }"><el-switch v-model="s.enabled" /></template>
          </el-table-column>
          <el-table-column label="栏目" min-width="148">
            <template #default="{ row: s }">
              <el-select v-model="s.key">
                <el-option v-for="(v, k) in titles" :key="k" :label="v" :value="k" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="推荐产品池" min-width="190">
            <template #default="{ row: s }">
              <el-select v-model="s.pool">
                <el-option label="自动 · 所有适用推荐池" value="@catalog" />
                <el-option v-for="p in pools" :key="p" :value="p" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="平台" min-width="170">
            <template #default="{ row: s }">
              <el-select v-model="s.platform">
                <el-option v-for="(v, k) in platforms" :key="k" :value="k" :label="v" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="展示数量" min-width="120">
            <template #default="{ row: s }">
              <el-input-number controls-position="right" v-model="s.count" :min="1" :max="10" />
            </template>
          </el-table-column>
        </el-table>
        <el-button
          type="primary"
          plain
          style="margin-top: 14px"
          :icon="Plus"
          @click="cfg.sections.push(section('featured', '官方精选'))"
        >
          新增栏目
        </el-button>
        <h3>型号偏好</h3>
        <p>命中规则的池内产品提高抽取权重。指定型号优先于本行系列关键词，多条命中时倍数相乘。</p>
        <el-table :data="cfg.rules" empty-text="暂无配置">
          <TableActionColumn>
              <template #default="{ $index: i }">
              <el-button link type="danger" @click="cfg.rules.splice(i, 1)">移除</el-button>
            </template>
          </TableActionColumn>
          <el-table-column type="index" width="50" />
          <el-table-column label="指定型号" min-width="185">
            <template #default="{ row: r }">
              <el-select v-model="r.device" filterable>
                <el-option v-for="(v, k) in models" :key="k" :value="Number(k)" :label="v || '按系列'" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="系列关键词" min-width="200">
            <template #default="{ row: r }">
              <el-input v-model="r.series" :disabled="!!r.device" placeholder="系列名，空为全局" />
            </template>
          </el-table-column>
          <el-table-column label="推荐产品池" min-width="185">
            <template #default="{ row: r }">
              <el-select v-model="r.pool"><el-option v-for="p in pools" :key="p" :value="p" /></el-select>
            </template>
          </el-table-column>
          <el-table-column label="权重倍数" min-width="130">
            <template #default="{ row: r }">
              <el-input-number controls-position="right" v-model="r.boost" :min="1" :max="10" />
              倍
            </template>
          </el-table-column>
        </el-table>
        <el-button
          type="primary"
          plain
          style="margin-top: 14px"
          :icon="Plus"
          @click="cfg.rules.push({ device: 0, series: '', pool, boost: 2 })"
        >
          添加规则
        </el-button>
      </el-tab-pane>
      <el-tab-pane label="发布与记录" name="release">
        <el-alert
          type="info"
          :closable="false"
          title="保存草稿仅更新预览。发布或回滚后，系统每分钟检查新版本并自动刷新首页缓存。小程序需要同时开启国内同步。"
        />
        <h3>发布开关</h3>
        <div class="switches">
          <label v-for="k in switchKeys" :key="k">
            {{ switches[k] }}
            <el-switch v-model="cfg[k]" />
          </label>
        </div>
        <h3>首页推荐范围</h3>
        <p>所有栏目仅展示适用的推荐池产品。产品不足时少展示，空栏目隐藏。</p>
        <small>iOS、Android 和国际站共用内容池、每日排序和移除记录。小程序与国内站共用国内快照。</small>
        <el-form class="settings" label-position="top">
          <el-form-item label="所有平台适用型号">
            <el-select filterable multiple v-model="cfg.devices" placeholder="不限制">
              <el-option v-for="(v, k) in models" :key="k" :label="v || '未选型号'" :value="Number(k)" />
            </el-select>
          </el-form-item>
        </el-form>
        <h3>Android 灰度范围</h3>
        <small>Android 单独控制开放比例、版本和测试安装标识。灰度设为 0 时，仅允许符合型号和版本条件的测试安装。</small>
        <el-form class="settings" label-position="top">
          <el-form-item label="Android 用户灰度比例 %">
            <el-input-number v-model="cfg.androidPercent" :min="0" :max="100" :precision="0" />
          </el-form-item>
          <el-form-item label="Android 版本号 versionCode">
            <el-select v-model="cfg.androidBuilds" filterable multiple allow-create default-first-option
              placeholder="输入正整数后按回车，如 4，空为不限" />
          </el-form-item>
          <el-form-item label="Android 测试安装标识">
            <el-select v-model="cfg.androidTesters" filterable multiple allow-create default-first-option
              placeholder="输入 cohort 后按回车，优先于灰度比例" />
          </el-form-item>
        </el-form>
        <h3>iOS、网站和小程序灰度范围</h3>
        <small>网站版本标识为 web。这里的版本和测试安装标识不影响 Android。</small>
        <el-form class="settings" label-position="top">
          <el-form-item label="用户灰度比例 %"><el-input-number v-model="cfg.percent" :min="0" :max="100" /></el-form-item>
          <el-form-item label="客户端版本">
            <el-select
              v-model="cfg.builds"
              filterable
              multiple
              allow-create
              default-first-option
              placeholder="输入精确版本后按回车，空为不限"
            />
          </el-form-item>
          <el-form-item label="测试安装标识">
            <el-select
              v-model="cfg.testers"
              multiple
              filterable
              allow-create
              default-first-option
              placeholder="输入 cohort 后按回车，优先于灰度比例"
            />
          </el-form-item>
        </el-form>
        <h3>发布记录</h3>
        <el-table :data="history" empty-text="尚未发布">
          <TableActionColumn>
            <template #default="{ row }">
              <el-button link @click="save(true, row.version)">回滚并创建新版本</el-button>
            </template>
          </TableActionColumn>
          <el-table-column label="版本" prop="version" />
          <el-table-column label="操作人" prop="author" />
          <el-table-column label="发布时间" prop="created" />
        </el-table>
      </el-tab-pane>
      <el-tab-pane label="近七天效果" name="stats">
        <div class="bar">
          <el-input v-model="statsQuery" placeholder="搜索 App ID" clearable :prefix-icon="Search" />
          <el-select v-model="statsPlatform" clearable placeholder="全部平台">
            <el-option v-for="(label, key) in metricPlatforms" :key="key" :value="key" :label="label" />
          </el-select>
          <small>各平台按曝光量分别取前 100 条，以下合计仅统计筛选结果</small>
        </div>
        <div class="metrics">
          <div>
            <small>卡片曝光</small>
            <b>{{ totalViews.toLocaleString() }}</b>
          </div>
          <div>
            <small>点击</small>
            <b>{{ totalClicks.toLocaleString() }}</b>
          </div>
          <div>
            <small>点击率</small>
            <b>{{ totalViews ? ((100 * totalClicks) / totalViews).toFixed(1) + '%' : '—' }}</b>
          </div>
        </div>
        <el-table :data="report" max-height="550" empty-text="暂无匹配的效果数据">
          <el-table-column prop="appId" label="App ID" min-width="115" />
          <el-table-column prop="platform" label="平台" min-width="105">
            <template #default="{ row }">{{ metricPlatforms[row.platform] || row.platform }}</template>
          </el-table-column>
          <el-table-column sortable prop="views" label="卡片曝光" min-width="122" />
          <el-table-column sortable prop="clicks" label="点击" min-width="98" />
          <el-table-column sortable prop="rate" label="点击率" min-width="108">
            <template #default="{ row }">{{ row.rate == null ? '—' : row.rate.toFixed(1) + '%' }}</template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>
    <el-drawer :model-value="!!panel" :title="panel" size="min(440px,100%)" @close="panel = ''">
      <template v-if="panel === '添加应用'">
        <h3>加入「{{ pool }}」</h3>
        <AppSearchSelect v-model="searchId" width="100%" />
        <el-button type="primary" :disabled="!searchId" @click="add(String(searchId))">加入</el-button>
        <el-divider />
        <h3>批量添加</h3>
        <el-input type="textarea" v-model="ids" :rows="6" placeholder="批量输入 App ID，空格或逗号分隔" />
        <el-button type="primary" @click="add(ids)">批量加入 {{ pool }}</el-button>
        <el-divider />
        <el-button :disabled="busy" @click="importBanners">复制两端原横幅到草稿</el-button>
      </template>
      <template v-else-if="panel === '全局禁推'">
        <p>全部 V2 栏目禁止推荐，不改变上架和搜索状态。</p>
        <el-input type="textarea" :rows="8" v-model="blockText" placeholder="App ID 列表，空格或逗号分隔" />
      </template>
      <el-form v-else-if="panel === '批量设置'" label-position="top">
        <h3>已选 {{ selected.length }} 款</h3>
        <p>仅更新填写的字段。</p>
        <el-form-item label="权重">
          <el-input-number v-model="batch.weight" :min="1" :max="100" placeholder="不修改" />
        </el-form-item>
        <el-form-item label="平台">
          <el-select v-model="batch.platform" clearable placeholder="不修改">
            <el-option v-for="(v, k) in platforms" :key="k" :value="k" :label="v" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-form v-else-if="panel === '编辑应用'" label-position="top">
        <h3>{{ details[form.appId]?.name }} · {{ form.appId }}</h3>
        <el-form-item label="权重"><el-input-number v-model="form.weight" :min="1" :max="100" /></el-form-item>
        <el-form-item label="平台">
          <el-select v-model="form.platform">
            <el-option v-for="(v, k) in platforms" :key="k" :value="k" :label="v" />
          </el-select>
        </el-form-item>
        <el-form-item label="指定型号">
          <el-select multiple filterable v-model="form.devices" placeholder="全部兼容型号">
            <el-option v-for="(v, k) in models" :key="k" :label="v || '未选型号'" :value="Number(k)" />
          </el-select>
        </el-form-item>
        <el-form-item label="起止日期（含当天）">
          <div class="dates">
            <el-date-picker
              v-for="field in dateFields"
              :key="field"
              :model-value="form[field]"
              @update:model-value="(v: string | null) => (form[field] = v || '')"
              value-format="YYYY-MM-DD"
              :placeholder="field === 'start' ? '不限开始' : '不限结束'"
            />
          </div>
        </el-form-item>
        <el-form-item label="冷却天数"><el-input-number v-model="form.cooldown" :min="0" :max="7" /></el-form-item>
        <el-form-item label="风格"><el-input v-model="form.style" /></el-form-item>
        <el-form-item label="内部备注"><el-input type="textarea" v-model="form.note" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="panel = ''">关闭</el-button>
        <el-button v-if="panel !== '添加应用'" type="primary" @click="apply">应用到草稿</el-button>
      </template>
    </el-drawer>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, onBeforeRouteLeave } from 'vue-router'
import Draggable from 'vuedraggable'
import HomeImagePreview from './HomeImagePreview.vue'
import HomeCacheManager from './HomeCacheManager.vue'
import VisualCatalog from './VisualCatalog.vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import TableActionColumn from '@/components/common/TableActionColumn.vue'
import ListToolbar from '@/components/common/ListToolbar.vue'
import { useListView } from '@/composables/useListView'
import { Search, Plus, View, DocumentChecked, Delete, CircleClose, QuestionFilled } from '@element-plus/icons-vue'
import AppSearchSelect from '@/components/common/AppSearchSelect.vue'
import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

const endpoint = '/admin/home-v2'
const clearingRails = ref(false)
async function clearRails() {
  clearingRails.value = true
  try {
    data<boolean>(await instance.post(endpoint + '/clear-rails'))
    ElMessage.success('已清空 iOS 和小程序所有机型的首页列表缓存，下次访问时自动重建')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '清理失败，请重试')
  } finally {
    clearingRails.value = false
  }
}
const platforms = { all: '全部平台', ios: 'iOS / Android / 国际站', wechat: '小程序 / 国内站' }
const metricPlatforms: Record<string, string> = { ios: 'iOS', android: 'Android', wechat: '小程序' }
const titles: Record<string, string> = { featured: '今日精选', discover: '值得发现', banner: '横幅' }
const switches = {
  enabled: '总开关',
  generate: '生成快照',
  ios: 'iOS / 国际站',
  android: 'Android',
  wechat: '小程序 / 国内站',
  sync: '国内同步',
  metrics: '效果统计',
}
const switchKeys = Object.keys(switches) as (keyof typeof switches)[]
const section = (key: string, pool: string, platform = 'all') => ({
  key,
  pool,
  platform,
  count: key === 'banner' ? 5 : 10,
  enabled: true,
})
const entry = (appId: number, pool: string, platform = 'all') => ({
  appId,
  pool,
  platform,
  devices: [] as number[],
  weight: 60,
  cooldown: 2,
  start: '',
  end: '',
  style: '',
  note: '',
  paused: false,
})
const createDraft = () => ({
  wechatOrder: {} as Record<string, number[]>,
  iosOrder: {} as Record<string, number[]>,
  enabled: false,
  generate: false,
  ios: false,
  android: false,
  androidPercent: 0,
  androidBuilds: [] as string[],
  androidTesters: [] as string[],
  wechat: false,
  sync: false,
  metrics: false,
  visualDiversity: false,
  visualPersonalization: false,
  poolPercent: 100,
  percent: 0,
  devices: [] as number[],
  builds: [] as string[],
  testers: [] as string[],
  excluded: [] as number[],
  rules: [] as { device: number; series: string; pool: string; boost: number }[],
  entries: [] as ReturnType<typeof entry>[],
  sections: [section('featured', '官方精选'), section('discover', '@catalog')],
})
const cfg = ref(createDraft())
const draftLabels: Record<keyof typeof cfg.value, string> = {
  ...switches,
  iosOrder: 'iOS / Android / 国际站首页排序',
  wechatOrder: '小程序首页排序',
  visualDiversity: '视觉多样性',
  visualPersonalization: '个性化推荐',
  poolPercent: '小程序首页推荐池占比',
  percent: 'iOS / 网站 / 小程序用户灰度比例',
  androidPercent: 'Android 用户灰度比例',
  androidBuilds: 'Android 版本号',
  androidTesters: 'Android 测试安装标识',
  devices: '指定型号',
  builds: '客户端版本',
  testers: '测试安装标识',
  excluded: '全局禁推',
  rules: '型号权重规则',
  entries: '推荐产品池',
  sections: '首页栏目',
}
type Stat = { appId: number; platform: string; views: number; clicks: number }
type State = {
  revision: number
  draft: typeof cfg.value
  models: Record<string, string>
  history: { version: number }[]
  status: string
  stats: Stat[]
}
type Card = {
  appId: number
  name: string
  rawImageUrl?: string
  garminImageUrl?: string
  garminStoreUrl?: string
  bannerImageUrl?: string
  heroFile?: { url?: string }
}
type Row = { key: string; products: Card[] }
type Preview = { featured?: number[]; version: number; base: Record<string, number[]>; editable: boolean; poolPercent?: number; priority: number[]; choices: Record<string, number[]>; titles: Record<string, string>; sections: Row[]; ages: Record<number, number>; eligible: number }
const ready = ref(false),
  busy = ref(false),
  revision = ref(0),
  status = ref('未读取')
const history = ref<State['history']>([]),
  models = ref<State['models']>({}),
  stats = ref<Stat[]>([])
const tab = ref('preview'),
  pool = ref('官方精选'),
  searchId = ref<number>(),
  ids = ref(String(useRoute().query.ids || ''))
const pools = computed(() => [
  ...new Set(['官方精选', '重点推广', '潜力新品', 'iOS 横幅', '微信横幅', ...cfg.value.entries.map((e) => e.pool)]),
])
const items = computed(() => cfg.value.entries.filter((e) => e.pool === pool.value))
type Detail = { authorName?: string; reason?: string; name: string; image: string; ios: boolean; banner: boolean }
const page = ref(1),
  checked = ref(false),
  details = ref<Record<number, Detail>>({})
type Entry = ReturnType<typeof entry>
const { prefs, columns, visible } = useListView('home-v2', ['权重', '平台 / 型号', '推荐日期', '冷却期', '风格 / 备注'])
const query = ref(''),
  channel = ref(''),
  state = ref(''),
  refresh = ref(0),
  checking = ref(false)
const panel = ref(''),
  blockText = ref(''),
  selected = ref<Entry[]>([]),
  form = ref(entry(0, '')),
  batch = ref<Partial<Entry>>({})
const dateFields = ['start', 'end'] as const
function platformLabel(key: string) {
  return platforms[key as keyof typeof platforms] || key
}
function modelNames(devices: number[]) {
  return devices?.length ? devices.map((id) => models.value[id] || id).join('、') : '全部兼容型号'
}
function edit(row: Entry) {
  form.value = { ...row, devices: [...(row.devices || [])] }
  panel.value = '编辑应用'
}
function apply() {
  if (panel.value === '全局禁推') {
    try {
      excluded.value = parse(blockText.value).join(', ')
    } catch (e) {
      ElMessage.error((e as Error).message)
      return
    }
  } else if (panel.value === '批量设置') {
    for (const row of selected.value) {
      if (batch.value.weight != null) row.weight = batch.value.weight
      if (batch.value.platform) row.platform = batch.value.platform
    }
  } else {
    const row = items.value.find((e) => e.appId === form.value.appId)
    if (form.value.end && form.value.start > form.value.end) {
      ElMessage.warning('结束日期不能早于开始日期')
      return
    }
    if (row) Object.assign(row, form.value)
  }
  panel.value = ''
}
function resetFilters() {
  query.value = ''
  channel.value = ''
  state.value = ''
}
const filtered = computed(() =>
  items.value.filter(
    (e) =>
      (!channel.value || channel.value === e.platform) &&
      (!state.value || e.paused === (state.value === 'off')) &&
      (String(e.appId) + ' ' + (details.value[e.appId]?.name || ''))
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
)
const pageItems = computed(() => filtered.value.slice((page.value - 1) * 50, page.value * 50))
watch(pool, resetFilters)
watch([pool, query, channel, state], () => {
  page.value = 1
})
watch(
  () => filtered.value.length,
  (n) => {
    page.value = Math.min(page.value, Math.max(1, Math.ceil(n / 50)))
  },
)
watch([() => items.value.map((e) => e.appId).join(','), refresh], async (_, __, onCleanup) => {
  let stale = false
  onCleanup(() => {
    stale = true
  })
  const appIds = items.value.map((e) => e.appId)
  checking.value = true
  checked.value = false
  const next: Record<number, Detail> = {}
  try {
    for (let i = 0; i < appIds.length; i += 250) {
      Object.assign(
        next,
        data<Record<number, Detail>>(await instance.post(endpoint + '/cards', appIds.slice(i, i + 250))),
      )
      if (stale) return
    }
    details.value = next
    checked.value = true
  } catch {
    if (!stale) ElMessage.warning('应用初筛暂不可用，名称搜索可能不完整，请使用预览复核')
  } finally {
    if (!stale) checking.value = false
  }
})
const statsQuery = ref(''),
  statsPlatform = ref('')
const report = computed(() =>
  stats.value
    .filter(
      (s) =>
        (!statsPlatform.value || s.platform === statsPlatform.value) &&
        String(s.appId).includes(statsQuery.value.trim()),
    )
    .map((s) => ({
      ...s,
      views: Number(s.views),
      clicks: Number(s.clicks),
      rate: Number(s.views) ? (100 * Number(s.clicks)) / Number(s.views) : null,
    })),
)
const totalViews = computed(() => report.value.reduce((a, r) => a + r.views, 0))
const totalClicks = computed(() => report.value.reduce((a, r) => a + r.clicks, 0))
const excluded = ref('')
const day = ref(new Date(Date.now() + 28800000).toISOString().slice(0, 10)),
  device = ref(0),
  platform = ref('ios'),
  result = ref<Preview>()
const cards = computed(() => result.value?.sections.flatMap((s) => s.products) || [])
function reason(key: string, appId: number) {
  if (currentOrder.value[key]?.includes(appId)) return '待保存'
  if (key === 'newest') return '仅推荐池，按上架时间倒序'
  if (key.startsWith('category:')) return '分类榜单'
  const source = cfg.value.sections.find((s) => s.key === key && ['all', platform.value].includes(s.platform))?.pool
  if (source === '@catalog') return '推荐池抽取'
  const item = cfg.value.entries.find((e) => e.pool === source && e.appId === appId)
  return item ? item.pool + ' · 权重 ' + item.weight : '推荐池抽取'
}
function parse(raw: string) {
  const list = raw
    .split(/[，,\s]+/)
    .filter(Boolean)
    .map(Number)
  if (list.some((id) => !Number.isSafeInteger(id) || id <= 0)) throw Error('请输入有效 App ID')
  return [...new Set(list)]
}
function add(raw: string) {
  try {
    const values = parse(raw)
    if (!pool.value.trim() || pool.value === '@catalog' || !values.length) throw Error('请选择池并输入应用')
    const existing = new Set(items.value.map((e) => e.appId))
    cfg.value.entries.push(...values.filter((id) => !existing.has(id)).map((id) => entry(id, pool.value)))
    const count = items.value.length - existing.size
    if (!count) {
      ElMessage.info('应用已在当前池中')
      return
    }
    ids.value = ''
    searchId.value = undefined
    panel.value = ''
    resetFilters()
    ElMessage.success('已加入 ' + count + ' 款应用')
  } catch (e) {
    ElMessage.error((e as Error).message)
  }
}
function data<T>(res: ApiResponse<T>): T {
  if (res.code !== 0 || res.data == null) throw Error(res.msg || '请求失败')
  return res.data
}
async function run(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
  } catch (e) {
    ElMessage.error((e as Error).message || '请求失败')
  } finally {
    busy.value = false
  }
}
function normalizeDraft(draft: State['draft']) {
  return {
    ...createDraft(),
    ...draft,
    poolPercent: 100,
    android: draft.android ?? false,
    androidPercent: draft.androidPercent ?? 0,
    androidBuilds: draft.androidBuilds ?? [],
    androidTesters: draft.androidTesters ?? [],
    visualDiversity: draft.visualDiversity ?? false,
    visualPersonalization: draft.visualPersonalization ?? false,
  }
}
function comparable(value: unknown) {
  // JSON object order has no meaning. Order within a section or recommendation list does.
  return JSON.stringify(value, (_, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item
    return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
  })
}
async function load() {
  const state = data<State>(await instance.get(endpoint, { params: { _: Date.now() } }))
  cfg.value = normalizeDraft(state.draft)
  excluded.value = cfg.value.excluded.join(', ')
  revision.value = state.revision
  models.value = state.models
  history.value = state.history
  status.value = state.status
  stats.value = state.stats
  ready.value = true
}
function importBanners() {
  return run(async () => {
    for (const [name, channel, path] of [
      ['iOS 横幅', 'ios', 'ios-home-recommendations'],
      ['微信横幅', 'wechat', 'wechat-home-banners'],
    ]) {
      const source = data<{ appIds?: number[] }>(await instance.get('/admin/website/' + path))
      for (const id of source.appIds || [])
        if (!cfg.value.entries.some((e) => e.pool === name && e.appId === id))
          cfg.value.entries.push(entry(id, name, channel))
      if (!cfg.value.sections.some((s) => s.key === 'banner' && [channel, 'all'].includes(s.platform)))
        cfg.value.sections.unshift({ ...section('banner', name, channel), enabled: false })
    }
    ElMessage.success('已复制到草稿，请在栏目中按需开启')
  })
}
function body() {
  if (!Number.isInteger(cfg.value.poolPercent)) throw Error('请填写小程序首页推荐池占比')
  const { androidPercent, androidBuilds, androidTesters } = cfg.value
  if (!Number.isInteger(androidPercent) || androidPercent < 0 || androidPercent > 100)
    throw Error('请填写 0 至 100 的 Android 灰度整数比例')
  if (androidBuilds.length > 100 || androidBuilds.some(build => !/^[1-9][0-9]{0,9}$/.test(build) || Number(build) > 2147483647))
    throw Error('Android versionCode 需要是正整数，最多填写 100 个版本')
  if (androidTesters.length > 1000 || androidTesters.some(id => !/^[a-zA-Z0-9-]{1,64}$/.test(id)))
    throw Error('Android 测试安装标识限 1 至 64 个字母、数字或连字符，最多填写 1000 个')
  return { ...cfg.value, excluded: parse(excluded.value) }
}
const currentOrder = ref<Record<string, number[]>>({})
type Removal = { key: string; appId: number; name: string; pool?: string }
const removals = ref<Removal[]>([])
const dirty = computed(() => Object.keys(currentOrder.value).length > 0)
const draftPreview = ref(false)
const previewRows = computed(() => {
  const rows = result.value?.sections || []
  if (!result.value?.choices) return [...rows.filter(row => row.key === 'banner'), ...rows.filter(row => row.key !== 'banner')]
  return [...new Set(['banner', 'newest', 'featured', 'discover', ...Object.keys(result.value.titles)])]
    .filter(key => result.value?.choices[key])
    .map(key => rows.find(row => row.key === key) || { key, products: [] })
})

const showAuthors = ref(true)
const authors = ref<Record<number, string>>({})
watch(() => {
  if (!showAuthors.value) return []
  if (tab.value === 'pool') return checked.value
    ? pageItems.value.filter(item => !details.value[item.appId]?.authorName).map(item => item.appId)
    : []
  return tab.value === 'preview' ? previewRows.value.flatMap(row => row.products.map(card => card.appId)) : []
}, async (ids, _, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })
  const missing = [...new Set(ids)].filter(id => !authors.value[id] || authors.value[id] === '查询失败')
  for (let i = 0; i < missing.length; i += 250) {
    const batch = missing.slice(i, i + 250)
    let info = details.value
    if (tab.value === 'preview') {
      try {
        info = data<Record<number, Detail>>(await instance.post(endpoint + '/cards', batch))
      } catch {
        // The product endpoint can also populate the owner.
      }
      if (stale) return
    }
    const pending = batch.filter(id => {
      const name = info[id]?.authorName?.trim()
      if (name) authors.value[id] = name
      return !name
    })
    async function loadOwner() {
      while (!stale && pending.length) {
        const id = pending.shift()!
        try {
          const product = data<{ user?: { nickname?: string; username?: string } }>(
            await instance.get(`/admin/products/get-by-appid/${id}?populate=user`),
          )
          if (!stale) authors.value[id] = product.user?.nickname?.trim() || product.user?.username?.trim() || '未署名'
        } catch {
          if (!stale) authors.value[id] = '查询失败'
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, pending.length) }, loadOwner))
    if (stale) return
  }
}, { immediate: true })

type Week = { start:string; today:string; version:number; generate:boolean; targets:Record<string,number>; days:Record<string,number> }
const week = ref<Week>()
const targetCount = computed(()=>Object.keys(week.value?.targets || {}).length)
const dates = computed(()=>Array.from({length:7},(_,i)=>new Date(Date.parse(week.value!.start)+i*86400000).toISOString().slice(0,10)))
const scope = () => ({day:day.value, platform:platform.value, device:device.value})
const rowTitle = (key:string) => titles[key] || (key==='newest' ? '最新上架' : result.value?.titles[key] || key)
const target = (key:string) => (draftPreview.value ? cfg.value.sections.find(s=>s.key===key && s.enabled && ['all',platform.value].includes(s.platform))?.count : week.value?.targets[key]) ?? 10
const filled = computed(() => !!result.value && !!previewRows.value.length &&
  previewRows.value.every(row => row.products.length >= target(row.key)))
const canSaveDaily = computed(() => !busy.value && !draftPreview.value && !!result.value?.editable &&
  (dirty.value || previewRows.value.some(row => row.products.length < target(row.key))))
const imageOf = (card:Card) => card.rawImageUrl || card.garminImageUrl || card.heroFile?.url
const editorOpen = ref(false)
const editing = ref<{row:Row; index:number; card?:Card; ids:number[]; info:Record<number,Detail> }>()
function connectIqLink(value?: string) {
  if (!value) return ''
  try {
    const url = new URL(value)
    if (!['https://apps.garmin.com', 'https://apps.garmin.cn'].includes(url.origin) ||
        url.username || url.password || !/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?apps\/[a-z0-9_-]+\/?$/i.test(url.pathname)) return ''
    return url.href
  } catch {
    return ''
  }
}
const storeLink = computed(() => connectIqLink(editing.value?.card?.garminStoreUrl))
async function openCard(row:Row,index:number) {
  const snapshot=result.value!
  const card=row.products[index]
  const used=new Set(cards.value.map(c=>c.appId))
  const priority=new Set(snapshot.priority)
  const percent=snapshot.poolPercent ?? -1
  const mixed=platform.value==='wechat' && percent>0 && percent<100
  const ids=snapshot.editable ? snapshot.choices[row.key].filter(id=>!used.has(id) &&
    (card ? !mixed || priority.has(id)===priority.has(card.appId) : canAppendIds(row.key, row.products.map(card => card.appId), id, priority))).slice(0,5) : []
  editing.value={row,index,card,ids,info:{}}
  editorOpen.value=true
  const current=editing.value
  if (!card && !ids.length) return
  try { current.info=data<Record<number,Detail>>(await instance.post(endpoint+'/cards',card ? [card.appId,...ids] : ids)) }
  catch { ElMessage.warning('作者和应用图片加载失败') }
}
function swap(id?:number) {
  const {row,index}=editing.value!
  editorOpen.value=false
  return replaceRow(row,index,id)
}
async function removeCard(pool?:string) {
  const {row,card}=editing.value!
  if (!card) return
  await stageRemoval(row,card,pool)
  if (removals.value.some(r=>r.appId===card.appId)) {
    editorOpen.value=false
    ElMessage.success('已从预览移出，点击页面顶部「保存」生效')
  }
}
async function readWeek() {
  week.value=data<Week>(await instance.get(endpoint+'/week',{params:{...scope(),_:Date.now()}}))
}
function generateDay() {
  return run(async()=>{
    data<boolean>(await instance.post(endpoint+'/generate',null,{params:{...scope(),version:week.value!.version}}))
    await readWeek()
    await dailyRequest({},false)
    if(previewRows.value.some(row=>row.products.length<target(row.key))) ElMessage.warning('部分栏目候选不足，可按现有数量保存')
    else ElMessage.success('当天全部分类已生成')
  })
}

function setRow(key: string, ids: number[]) {
  return preview({ ...currentOrder.value, [key]: ids })
}

function canAppendIds(key: string, ids: number[], id: number, priority: Set<number>) {
  const percent = result.value?.poolPercent ?? -1
  if (key === 'newest' || platform.value !== 'wechat' || percent < 0 || !priority.has(id)) return true
  return ids.filter(appId => priority.has(appId)).length < Math.round(target(key) * percent / 100)
}

function reorderRow(row: Row, products: Card[]) {
  if (busy.value || !result.value?.editable || !result.value.choices[row.key]) return
  const ids = products.map(card => card.appId)
  if (ids.some((id, i) => id !== row.products[i].appId)) return setRow(row.key, ids)
}

function fillGaps() {
  const snapshot = result.value
  if (!snapshot?.editable || busy.value) return
  const used = new Set([...cards.value.map(card => card.appId), ...removals.value.map(item => item.appId)])
  const priority = new Set(snapshot.priority)
  const changes = { ...currentOrder.value }
  let added = 0
  // Give rows with fewer alternatives first pick of shared candidates.
  const rows = previewRows.value.filter(row => row.products.length < target(row.key))
    .map(row => ({ row, choices: snapshot.choices[row.key].filter(id => !used.has(id)) }))
    .sort((a, b) => a.choices.length - b.choices.length)
  for (const { row, choices } of rows) {
    const ids = row.products.map(card => card.appId)
    for (const id of choices) {
      if (ids.length >= target(row.key)) break
      if (used.has(id) || !canAppendIds(row.key, ids, id, priority)) continue
      ids.push(id)
      used.add(id)
    }
    if (ids.length > row.products.length) {
      changes[row.key] = ids
      added += ids.length - row.products.length
    }
  }
  if (!added) return ElMessage.warning('暂无符合条件的候选应用')
  return run(async () => {
    await dailyRequest(changes, false)
    const missing = previewRows.value.reduce((sum, row) => sum + Math.max(0, target(row.key) - row.products.length), 0)
    if (missing) ElMessage.warning(`已补入 ${added} 个应用，仍缺 ${missing} 个，请检查候选应用`)
    else ElMessage.success(`已补齐 ${added} 个应用，保存后生效`)
  })
}

function replaceRow(row: Row, index?: number, target?: number) {
  if (!result.value || busy.value) return
  const used = new Set(cards.value.map(card => card.appId))
  const priority = new Set(result.value.priority)
  const percent = result.value.poolPercent ?? -1
  const mixed = platform.value === 'wechat' && percent > 0 && percent < 100
  const adding = index === row.products.length
  const choices = result.value.choices[row.key].filter(id => !used.has(id) && (!adding || canAppendIds(row.key, row.products.map(card => card.appId), id, priority)))
  const ids = row.products.map(card => card.appId)
  const ranked = row.key === 'newest' || row.key.startsWith('category:')
  let changed = 0
  const count = index === undefined ? ids.length || 10 : 1
  for (let i = 0; i < count; i++) {
    const slot = index ?? i
    const candidates = choices.filter(id => !used.has(id) &&
      (!mixed || !ids[slot] || priority.has(id) === priority.has(ids[slot])))
    if (target !== undefined && !candidates.includes(target))
      return ElMessage.warning('应用已展示或不符合当前栏目、型号或推荐池比例')
    if (!candidates.length) continue
    ids[slot] = target ?? candidates[ranked ? 0 : Math.floor(Math.random() * candidates.length)]
    used.add(ids[slot])
    changed++
  }
  if (!changed) return ElMessage.warning('没有更多可替换的应用')
  if (changed < count) ElMessage.info('候选不足，已替换 ' + changed + ' 个')
  return setRow(row.key, ids)
}

async function specify(row: Row, index: number) {
  const before = result.value
  const answer = await ElMessageBox.prompt(index === row.products.length ? '输入新增应用的 App ID' : '输入替换应用的 App ID', '指定应用', {
    inputPattern: /^[1-9]\d*$/, inputErrorMessage: '请输入有效数字',
  }).catch(() => null)
  if (answer && before === result.value) replaceRow(row, index, Number(answer.value))
}

function stageRemoval(row: Row, card: Card, pool?: string) {
  if (busy.value || removals.value.some(r => r.appId === card.appId)) return
  const pending = [...removals.value, { key: row.key, appId: card.appId, name: card.name, pool }]
  const ids = row.products.map(p => p.appId).filter(id => id !== card.appId)
  return preview({ ...currentOrder.value, [row.key]: ids }, pending)
}

function undoRow(key: string) {
  const next = { ...currentOrder.value }
  delete next[key]
  return preview(next, removals.value.filter(r => r.key !== key))
}

async function dailyRequest(changes: Record<string, number[]>, save: boolean, pending = removals.value) {
  const previous = result.value
  const next = data<Preview>(await instance.post(endpoint + '/daily', {
    version: previous?.version || 0, base: previous?.base || {}, changes,
    draftRevision: revision.value,
    removals: pending.map(({ key, appId, pool }) => ({ key, appId, pool })),
  }, { params: { day: day.value, platform: platform.value, device: device.value, save } }))
  if (save && pending.some(r => r.pool)) {
    cfg.value.entries = cfg.value.entries.filter(e => !pending.some(r => r.appId === e.appId && r.pool === e.pool))
    revision.value++
  }
  result.value = next
  removals.value = save ? [] : pending
  currentOrder.value = save ? {} : changes
}

function preview(changes: Record<string, number[]>, pending = removals.value) {
  return run(() => dailyRequest(changes, false, pending))
}

async function saveDaily() {
  if (!canSaveDaily.value) return false
  let saved = false
  await run(async () => {
    const poolChanged = removals.value.some(r => r.pool)
    await dailyRequest(currentOrder.value, true)
    saved = true
    if (poolChanged) {
      try {
        const state = data<State>(await instance.get(endpoint, { params: { _: Date.now() } }))
        history.value = state.history
        status.value = state.status
      } catch {
        ElMessage.warning('已保存，发布记录刷新失败，请刷新页面查看')
      }
    }
    await readWeek().catch(()=>ElMessage.warning("日期状态刷新失败"))
    ElMessage.success(poolChanged ? '已移出官方精选池，并清除今天及以后的已排推荐' : '已保存，所选首页快照已生效')
  })
  return saved
}

async function confirmLeave() {
  if (busy.value && tab.value === 'preview') return false
  if (!dirty.value) return true
  const answer = await ElMessageBox.confirm('首页推荐有未保存的修改，是否保存并立即生效？', '离开首页推荐', {
    confirmButtonText: '保存并继续', cancelButtonText: '放弃修改', distinguishCancelAndClose: true,
    closeOnClickModal: false, type: 'warning',
  }).then(() => 'save').catch(action => action)
  if (answer === 'save') return saveDaily()
  if (answer !== 'cancel') return false
  currentOrder.value = {}
  removals.value = []
  result.value = undefined
  return true
}

async function reloadDay() {
  if (busy.value || !(await confirmLeave())) return
  draftPreview.value = false
  result.value = undefined
  week.value=undefined
  await run(async()=>{
    await readWeek()
    if(day.value in week.value!.days) await dailyRequest({},false)
  })
}
async function changeScope(key: 'platform' | 'device' | 'day', value: string | number) {
  if (busy.value || !(await confirmLeave())) return
  if (key === 'platform') platform.value = String(value)
  if (key === 'device') device.value = Number(value)
  if (key === 'day') day.value = String(value)
  await reloadDay()
}
async function beforeTab(next: string, previous: string) {
  if (previous === 'preview' && (busy.value || !(await confirmLeave()))) return false
  if (next === 'preview') await reloadDay()
  return true
}
async function showDraft() {
  tab.value = 'preview'
  draftPreview.value = true
  result.value = undefined
  await run(fetchPreview)
}
function guardUnload(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}
onBeforeRouteLeave(confirmLeave)
onBeforeUnmount(() => window.removeEventListener('beforeunload', guardUnload))

async function fetchPreview() {
  const context = () => comparable([day.value, device.value, platform.value, body()])
  const request = context()
  const response = data<Preview>(
    await instance.post(endpoint + '/preview', body(), {
      params: { device: device.value, platform: platform.value, day: day.value },
    }),
  )
  if (request === context()) result.value = response
}
async function save(publish: boolean, restore = 0, removal?: Entry) {
  if (
    publish &&
    !(await ElMessageBox.confirm(
      restore ? '将覆盖草稿并重新发布版本 ' + restore : '确认发布当前草稿及首页推荐设置？',
      '发布推荐配置',
      { type: 'warning' },
    )
      .then(() => true)
      .catch(() => false))
  )
    return
  await run(async () => {
    const payload = restore ? cfg.value : body()
    if (removal) {
      payload.entries = payload.entries.filter((e) => e.pool !== removal.pool || e.appId !== removal.appId)
    }
    try {
      revision.value = data<number>(
        await instance.put(endpoint, payload, {
          params: { revision: revision.value, publish, restore },
        }),
      )
    } catch (e) {
      if ((e as ApiResponse<unknown>)?.code !== 409) throw e
      const latest = data<State>(await instance.get(endpoint, { params: { _: Date.now() } }))
      const remote = normalizeDraft(latest.draft)
      const keys = new Set([...Object.keys(payload), ...Object.keys(remote)] as (keyof typeof remote)[])
      const changed = [...keys]
        .filter(key => comparable(payload[key]) !== comparable(remote[key]))
        .map(key => draftLabels[key] ?? key)
      const summary = changed.length ? `差异项为${changed.join('、')}。` : '本页内容与最新草稿一致。'
      const reload = await ElMessageBox.confirm(
        `本页基于草稿 ${revision.value}，最新草稿为 ${latest.revision}。${summary}载入最新草稿会丢弃本页编辑。`,
        '草稿版本冲突',
        {
          type: 'warning',
          confirmButtonText: '放弃编辑并载入最新',
          cancelButtonText: '保留本页编辑',
          autofocus: false,
        },
      )
        .then(() => true)
        .catch(() => false)
      if (reload) await load()
      return
    }
    if (removal) cfg.value.entries = payload.entries
    try {
      await load()
    } catch {
      if (restore) ready.value = false
      ElMessage.warning((publish ? '已发布' : '已保存') + '，但读取最新配置失败，请刷新页面')
      return
    }
    ElMessage.success(removal ? '已从当前池移出并保存草稿，发布后生效' : publish || restore ? '已发布，下一轮将自动更新首页缓存' : '草稿已保存')
    if (!removal && tab.value === 'preview') {
      try {
        await fetchPreview()
      } catch {
        ElMessage.warning('配置已保存，预览刷新失败，请重新生成预览')
      }
    }
  })
}
onMounted(async () => {
  await run(load)
  window.addEventListener('beforeunload', guardUnload)
  if (ready.value && ids.value) {
    tab.value = 'pool'
    panel.value = '添加应用'
  } else if (ready.value) await reloadDay()
})
</script>
<style scoped>
main {
  min-width: 0;
  color: var(--el-text-color-primary);
}
header,
footer,
.bar,
.line {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
header,
footer {
  justify-content: space-between;
}
header,
.bar {
  margin-bottom: 18px;
}
footer {
  margin-top: 16px;
}
h2,
h3 {
  margin: 0;
}
h2 {
  font-size: 24px;
}
h3 {
  font-size: 16px;
  margin: 16px 0;
}
small,
p {
  display: block;
  color: var(--el-text-color-secondary);
  line-height: 1.7;
}
header small {
  margin-top: 5px;
}
.el-tabs {
  padding: 0 22px 20px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 14px;
}
:deep(.el-tabs__item) {
  height: 54px;
}
:deep(.el-tabs__nav-wrap:after) {
  height: 1px;
}
:deep(.el-tabs__header) {
  margin-bottom: 20px;
}
.bar .el-select {
  width: 160px;
}
.bar .el-select.channel {
  width: 215px;
}
.bar > .el-input {
  width: 225px;
}
.bar .el-button + .el-button,
.line .el-button + .el-button {
  margin-left: 0;
}
.push {
  margin-left: auto;
}
.app-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 8px;
}
.app-title.editor-links { margin-top: 8px; gap: 16px; flex-wrap: wrap; font-size: 13px; color: var(--el-text-color-secondary) }
.app-title a {
  color: var(--el-color-primary);
  font-size: 12px;
  white-space: nowrap;
}
.app-name {
  padding: 0;
  background: transparent;
  border: none;
  font: inherit;
  font-weight: 600;
  color: var(--el-text-color-primary);
  cursor: pointer;
  text-align: left;
}
.app-name:hover {color: var(--el-color-primary)}
.identity {
  display: flex;
  align-items: center;
  gap: 12px;
}
.identity .screening-reason {
  display: block;
  color: var(--el-color-danger);
  white-space: normal;
  line-height: 1.5;
}
.identity :deep(.thumbnail) {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  object-fit: contain;
  border-radius: 50%;
}
.identity small {
  font-size: 12px;
}
.el-table {
  --el-table-header-bg-color: var(--el-fill-color-light);
  --el-table-header-text-color: var(--el-text-color-regular);
}
.el-table .el-input-number {
  width: 86px;
}
.dates,
.settings,
.metrics,
.switches {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.dates,
.dates :deep(.el-date-editor) {
  width: 100%;
}
.settings,
.switches,
.metrics {
  margin: 20px 0;
}
.settings {
  column-gap: 24px;
  row-gap: 0;
}
.switches,
.metrics {
  grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
}
.switches label,
.metrics div {
  padding: 14px;
  border-radius: 10px;
  background: var(--el-fill-color-lighter);
  overflow-wrap: anywhere;
}
.switches label {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.metrics b {
  display: block;
  font-size: 22px;
  margin-top: 5px;
}
:deep(.el-drawer__body) > .el-button {
  margin-top: 12px;
}
@media (max-width: 760px) {
  .settings,
  .dates {
    grid-template-columns: 1fr;
  }
  .el-tabs {
    padding: 0 10px 14px;
  }
  .push {
    margin-left: 0;
  }
  .bar > .el-input,
  .bar .el-select {
    max-width: 100%;
  }
}

.compactHome header,.scope { margin-bottom:8px }
.compactHome header > div:first-child { display:flex; align-items:center; gap:14px }
.compactHome h2 { font-size:20px }
.compactHome :deep(.el-tabs__item) { height:38px }
.compactHome :deep(.el-tabs__header) { margin-bottom:10px }
.compactHome .el-tabs { padding:0 15px 8px }
.rail-name { font-size:14px; line-height:16px }
.rail-name small { line-height:15px; font-size:12px }
.week,.faces,.candidates { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:6px }
.week button,.candidates button { font:inherit; cursor:pointer; background:var(--el-bg-color); color:inherit; border:1px solid var(--el-border-color); border-radius:9px; padding:6px }
.week .selected,.week button:hover,.candidates button:hover { border-color:var(--el-color-primary); background:var(--el-color-primary-light-9); color:var(--el-color-primary) }
.complete { color:var(--el-color-success) }
.summary { margin:6px 0 }
.overview { overflow:auto; padding-block:28px }
.rail { display:grid; grid-template-columns:100px 1fr 75px; align-items:center; gap:8px; min-width:1045px; border-top:1px solid var(--el-border-color-lighter); padding:2px 0 }
.rail .el-button { margin:0; display:block; font-size:12px; height:16px; padding:0 }
.faces { grid-template-columns:repeat(10,minmax(0,1fr)); justify-items:center; align-items:center }
.face,.gap { padding:0; border:0; border-radius:50%; width:min(100%,120px); aspect-ratio:1; display:grid; place-items:center; background:var(--el-fill-color-light); color:var(--el-text-color-placeholder); font-size:12px }
.add-slot { cursor:pointer; color:var(--el-color-primary); border:1px dashed currentColor }
.add-slot:hover { background:var(--el-color-primary-light-9) }
.face { cursor:pointer; background:black }
.face { position:relative }
.face[draggable="true"] { cursor:grab }
.drag-ghost { opacity:.35 }
.faces:has(.face-author) { padding-top:6px }
.face-author {
  position:absolute; top:-6px; right:-2px; z-index:3; max-width:80%; box-sizing:border-box;
  padding:0 4px; font-size:11px; border-radius:5px; background:rgba(15,23,42,.88); color:white;
  overflow:hidden; white-space:nowrap; text-overflow:ellipsis; line-height:15px;
}
.face:hover,.face:focus-visible { outline:2px solid var(--el-color-primary) }
.face img,.portrait,.candidates img { display:block; width:100%; aspect-ratio:1; border-radius:50%; object-fit:contain; background:black }
.changed { outline:2px solid var(--el-color-success) }
.portrait { width:min(132px,32vw); flex:none }
.candidates { grid-template-columns:repeat(5,minmax(0,1fr)); margin-top:12px }
.card-author { display:block; overflow-wrap:anywhere }
.candidates .card-author { white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.candidates button { min-width:0 }
.candidates img { margin-bottom:4px }
.face img,.portrait,.candidates img {
  position:relative;
  pointer-events:none;
  transition:transform .16s ease;
}
.portrait { pointer-events:auto }
.faces:not(:has(.drag-ghost)) .face:is(:hover,:focus-visible) img,.portrait:hover,.candidates button:is(:hover,:focus-visible) img {
  z-index:2;
  transform:scale(1.4);
  box-shadow:0 4px 16px #0004;
}
@media(max-width:640px) {
  .candidates { grid-template-columns:repeat(auto-fit,minmax(88px,1fr)) }
}
.short { color:var(--el-color-warning) }
@media(max-width:950px) { .week { overflow:auto; grid-template-columns:repeat(7,105px) } }
</style>
