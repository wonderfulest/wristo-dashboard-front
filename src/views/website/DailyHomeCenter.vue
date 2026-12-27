<template>
  <main v-loading="busy">
    <header>
      <div><h2>首页推荐中心</h2><small>草稿 {{revision}} · 当前发布 {{history[0]?.version || '无'}} · {{status}}</small></div>
      <div><el-button :disabled="!ready" @click="save(false)">保存草稿</el-button>
        <el-button type="primary" :disabled="!ready" @click="save(true)">发布配置</el-button></div>
    </header>
    <p>选择「全部平台」可让 iOS、小程序和网站共用推荐规则。国际站与 iOS 共用每日推荐，国内站与小程序共用每日推荐。实际展示受机型、上架状态和安装链接限制。网站灰度版本标识为 web。</p>
    <el-alert v-if="!ready" title="推荐服务未启用或读取失败，原首页继续工作" type="warning" :closable="false"/>
    <el-tabs v-else v-model="tab">
      <el-tab-pane label="推荐产品池" name="pool">
        <div class="bar">
          <el-select v-model="pool" filterable allow-create default-first-option placeholder="选择或新建池">
            <el-option v-for="p in pools" :key="p" :value="p"/>
          </el-select>
          <AppSearchSelect v-model="searchId" width="245px"/>
          <el-button @click="add(String(searchId || ''))">加入</el-button>
          <el-button @click="importBanners">复制两端原横幅到草稿</el-button>
        </div>
        <div class="bar"><el-input v-model="ids" placeholder="批量输入 App ID，空格或逗号分隔" style="width:420px"/>
          <el-button type="primary" @click="add(ids)">批量加入 {{pool}}</el-button>
          <span>共 {{items.length}} 款</span></div>
        <el-pagination v-if="items.length>50" v-model:current-page="page" :total="items.length" :page-size="50" layout="prev,pager,next"/>
        <el-table :data="pageItems" row-key="appId" max-height="520">
          <el-table-column label="应用" width="216" fixed><template #default="{row}">
            <div class="identity">
              <img v-if="details[row.appId]?.image" :src="details[row.appId].image" loading="lazy"/>
              <div>{{row.appId}} · {{details[row.appId]?.name || (checked ? '未通过初筛' : '待核验')}}
                <small v-if="details[row.appId]">{{details[row.appId].ios?'iOS 可用':'无有效商店链接'}} · {{details[row.appId].banner?'有横幅':'无横幅'}}</small>
              </div>
            </div>
          </template></el-table-column>
          <el-table-column label="权重" width="120"><template #default="{row}"><el-input-number v-model="row.weight" :min="1" :max="100" controls-position="right"/></template></el-table-column>
          <el-table-column label="平台" width="165"><template #default="{row}"><el-select v-model="row.platform"><el-option v-for="(v,k) in platforms" :key="k" :value="k" :label="v"/></el-select></template></el-table-column>
          <el-table-column label="指定型号" width="195"><template #default="{row}"><el-select multiple collapse-tags filterable v-model="row.devices" placeholder="全部兼容型号"><el-option v-for="(v,k) in models" :key="k" :label="v || '未选型号'" :value="Number(k)"/></el-select></template></el-table-column>
          <el-table-column label="起止日期（含当天）" width="190"><template #default="{row}">
            <el-date-picker v-for="field in ['start','end']" :key="field" :model-value="row[field]" @update:model-value="(v:string|null)=>row[field]=v || ''" value-format="YYYY-MM-DD" :placeholder="field==='start'?'不限开始':'不限结束'" style="width:165px"/>
          </template></el-table-column>
          <el-table-column label="冷却天数" width="115"><template #default="{row}"><el-input-number v-model="row.cooldown" :min="0" :max="7" controls-position="right"/></template></el-table-column>
          <el-table-column label="风格 / 备注" width="165"><template #default="{row}"><el-input v-model="row.style" placeholder="风格"/><el-input v-model="row.note" placeholder="内部备注"/></template></el-table-column>
          <el-table-column label="操作" width="126" fixed="right"><template #default="{row}"><el-switch v-model="row.paused" active-text="暂停"/><el-button link type="danger" @click="cfg.entries=cfg.entries.filter(e=>e!==row)">移出</el-button></template></el-table-column>
        </el-table>
        <h3>全部 V2 栏目禁止推荐</h3>
        <el-input type="textarea" v-model="excluded" placeholder="App ID 列表，不改变上架和搜索状态"/>
      </el-tab-pane>
      <el-tab-pane label="栏目与型号" name="sections">
        <p>按顺序分配候选并去重。横幅只使用 HTTPS 图片。原有榜单与分类继续独立加载。</p>
        <div class="bar" v-for="(s,i) in cfg.sections" :key="i">
          <el-switch v-model="s.enabled"/>
          <el-select v-model="s.key"><el-option v-for="(v,k) in titles" :key="k" :label="v" :value="k"/></el-select>
          <el-select v-model="s.pool"><el-option label="自动 · 全部上架产品" value="@catalog"/><el-option v-for="p in pools" :key="p" :value="p"/></el-select>
          <el-select v-model="s.platform"><el-option v-for="(v,k) in platforms" :key="k" :value="k" :label="v"/></el-select>
          <el-input-number v-model="s.count" :min="1" :max="10"/>
          <el-button :disabled="!i" @click="cfg.sections.splice(i-1,0,...cfg.sections.splice(i,1))">上移</el-button>
          <el-button link type="danger" @click="cfg.sections.splice(i,1)">删除</el-button>
        </div>
        <el-button @click="cfg.sections.push(section('featured','官方精选'))">新增栏目</el-button>
        <h3>型号偏好</h3>
        <p>命中规则的池内产品提高抽取权重。指定型号优先于本行系列关键词，多条命中时倍数相乘。</p>
        <div v-for="(r,i) in cfg.rules" :key="i" class="bar">
          <el-select v-model="r.device" filterable><el-option v-for="(v,k) in models" :key="k" :value="Number(k)" :label="v || '按系列'"/></el-select>
          <el-input v-model="r.series" style="width:175px" :disabled="!!r.device" placeholder="系列名，空为全局"/>
          <el-select v-model="r.pool"><el-option v-for="p in pools" :key="p" :value="p"/></el-select>
          <el-input-number v-model="r.boost" :min="1" :max="10"/> 倍
          <el-button link type="danger" @click="cfg.rules.splice(i,1)">移除</el-button>
        </div>
        <el-button @click="cfg.rules.push({device:0,series:'',pool,boost:2})">添加规则</el-button>
      </el-tab-pane>
      <el-tab-pane label="预览草稿" name="preview">
        <div class="bar">
          <el-select v-model="platform"><el-option label="iOS / 国际站" value="ios"/><el-option label="小程序 / 国内站" value="wechat"/></el-select>
          <el-select filterable v-model="device"><el-option v-for="(v,k) in models" :key="k" :label="v || '未选型号'" :value="Number(k)"/></el-select>
          <el-date-picker v-model="day" value-format="YYYY-MM-DD" :clearable="false"/>
          <el-button type="primary" @click="preview">生成预览</el-button>
        </div>
        <p>按主目录模拟，国内端还会按本地目录复核。对比使用已生成的历史快照。</p>
        <template v-if="result">
          <h3>初筛 {{result.eligible}} 款 · 入选 {{cards.length}} 款 · 与昨日重复 {{cards.filter(c=>result?.ages[c.appId]===1).length}} 款</h3>
          <section v-for="s in result.sections" :key="s.key">
            <h3>{{titles[s.key]}}</h3>
            <div class="grid"><div v-for="card in s.products" :key="card.appId">
              <img :src="s.key==='banner'?card.bannerImageUrl:card.rawImageUrl || card.garminImageUrl || card.heroFile?.url"/>
              <strong>{{card.name}}</strong><small>{{card.appId}} · {{reason(s.key,card.appId)}}</small>
              <small>{{result.ages[card.appId] ? result.ages[card.appId]+' 天前入选' : '近七天未入选'}}</small>
            </div></div>
          </section>
        </template>
      </el-tab-pane>
      <el-tab-pane label="灰度与发布记录" name="release">
        <el-alert type="info" :closable="false" title="只有发布后才生效。关闭总开关即可回退原首页。小程序需要同时开启国内同步。"/>
        <div class="bar"><el-switch v-for="k in switchKeys" :key="k" v-model="cfg[k]" :active-text="switches[k]"/></div>
        <el-form label-width="140px">
          <el-form-item label="灰度比例 %"><el-input-number v-model="cfg.percent" :min="0" :max="100"/></el-form-item>
          <el-form-item label="仅指定型号"><el-select filterable multiple v-model="cfg.devices" placeholder="不限制"><el-option v-for="(v,k) in models" :key="k" :label="v || '未选型号'" :value="Number(k)"/></el-select></el-form-item>
          <el-form-item label="客户端版本"><el-select v-model="cfg.builds" filterable multiple allow-create default-first-option placeholder="输入精确版本后按回车，空为不限"/></el-form-item>
          <el-form-item label="测试安装标识"><el-select v-model="cfg.testers" multiple filterable allow-create default-first-option placeholder="输入 cohort 后按回车，优先于灰度比例"/></el-form-item>
        </el-form>
        <el-table :data="history"><el-table-column label="版本" prop="version"/><el-table-column label="操作人" prop="author"/><el-table-column label="发布时间" prop="created"/>
          <el-table-column label="操作"><template #default="{row}"><el-button link @click="save(true,row.version)">回滚并创建新版本</el-button></template></el-table-column>
        </el-table>
      </el-tab-pane>
      <el-tab-pane label="近七天效果" name="stats">
        <el-table :data="stats"><el-table-column prop="appId" label="App ID"/><el-table-column prop="platform" label="平台"/><el-table-column prop="views" label="卡片曝光"/><el-table-column prop="clicks" label="点击"/>
          <el-table-column label="点击率"><template #default="{row}">{{Number(row.views)?(100*row.clicks/row.views).toFixed(1)+'%':'—'}}</template></el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import AppSearchSelect from '@/components/common/AppSearchSelect.vue'
import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

const endpoint = '/admin/home-v2'
const platforms = {all:'全部平台',ios:'iOS / 国际站',wechat:'小程序 / 国内站'}
const titles:Record<string,string> = {featured:'今日精选',discover:'值得发现',banner:'横幅'}
const switches = {enabled:'总开关',generate:'生成快照',ios:'iOS / 国际站',wechat:'小程序 / 国内站',sync:'国内同步',metrics:'效果统计'}
const switchKeys = Object.keys(switches) as (keyof typeof switches)[]
const section = (key:string,pool:string,platform='all') => ({key,pool,platform,count:key==='banner'?5:10,enabled:true})
const entry = (appId:number,pool:string,platform='all') => ({appId,pool,platform,devices:[] as number[],weight:60,cooldown:2,start:'',end:'',style:'',note:'',paused:false})
const cfg = ref({
  enabled:false,generate:false,ios:false,wechat:false,sync:false,metrics:false,percent:0,
  devices:[] as number[], builds:[] as string[],testers:[] as string[],excluded:[] as number[],
  rules:[] as {device:number;series:string;pool:string;boost:number}[],
  entries:[] as ReturnType<typeof entry>[],
  sections:[section('featured','官方精选'),section('discover','@catalog')]
})
type State = {revision:number;draft:typeof cfg.value;models:Record<string,string>;history:{version:number}[];status:string;stats:object[]}
type Card = {appId:number;name:string;rawImageUrl?:string;garminImageUrl?:string;bannerImageUrl?:string;heroFile?:{url?:string}}
type Preview = {sections:{key:string;products:Card[]}[];ages:Record<number,number>;eligible:number}
const ready=ref(false),busy=ref(false),revision=ref(0),status=ref('未读取')
const history=ref<State['history']>([]),models=ref<State['models']>({}),stats=ref<object[]>([])
const tab=ref('pool'),pool=ref('官方精选'),searchId=ref<number>(),ids=ref(String(useRoute().query.ids || ''))
const pools=computed(()=>[...new Set(['官方精选','重点推广','潜力新品','iOS 横幅','微信横幅',...cfg.value.entries.map(e=>e.pool)])])
const items=computed(()=>cfg.value.entries.filter(e=>e.pool===pool.value))
type Detail={name:string;image:string;ios:boolean;banner:boolean}
const page=ref(1),checked=ref(false),details=ref<Record<number,Detail>>({})
const pageItems=computed(()=>items.value.slice((page.value-1)*50,page.value*50))
watch(pool,()=>{page.value=1})
watch(()=>items.value.length,n=>{page.value=Math.min(page.value,Math.max(1,Math.ceil(n/50)))})
let lookup=0
watch(()=>pageItems.value.map(e=>e.appId),async appIds=>{
  const ticket=++lookup
  details.value={}; checked.value=false
  if(!appIds.length)return
  try {
    const response=data<Record<number,Detail>>(await instance.post(endpoint+'/cards',appIds))
    if(ticket===lookup){details.value=response;checked.value=true}
  } catch { if(ticket===lookup) ElMessage.warning('应用初筛暂不可用，请使用预览复核') }
})
const excluded=ref('')
const day=ref(new Date(Date.now()+28800000).toISOString().slice(0,10)),device=ref(0),platform=ref('ios'),result=ref<Preview>()
const cards=computed(()=>result.value?.sections.flatMap(s=>s.products) || [])
watch([day,device,platform,cfg,excluded],()=>{result.value=undefined},{deep:true})
function reason(key:string,appId:number){
  const source=cfg.value.sections.find(s=>s.key===key && ['all',platform.value].includes(s.platform))?.pool
  const item=cfg.value.entries.find(e=>e.pool===source && e.appId===appId)
  return item ? item.pool+' · 权重 '+item.weight : '自动抽取'
}
function parse(raw:string) {
  const list=raw.split(/[，,\s]+/).filter(Boolean).map(Number)
  if(list.some(id=>!Number.isSafeInteger(id)||id<=0)) throw Error('请输入有效 App ID')
  return [...new Set(list)]
}
function add(raw:string){
  try {
    const values=parse(raw)
    if(!pool.value.trim() || pool.value==='@catalog' || !values.length) throw Error('请选择池并输入应用')
    const existing=new Set(items.value.map(e=>e.appId))
    cfg.value.entries.push(...values.filter(id=>!existing.has(id)).map(id=>entry(id,pool.value)))
    ids.value=''; searchId.value=undefined
  } catch(e){ ElMessage.error((e as Error).message) }
}
function data<T>(res:ApiResponse<T>):T {
  if(res.code!==0 || res.data==null) throw Error(res.msg || '请求失败')
  return res.data
}
async function run(fn:()=>Promise<void>){
  busy.value=true
  try { await fn() } catch(e) { ElMessage.error((e as Error).message || '请求失败') }
  finally { busy.value=false }
}
async function load(){
  const state=data<State>(await instance.get(endpoint))
  Object.assign(cfg.value,state.draft)
  excluded.value=cfg.value.excluded.join(', ')
  revision.value=state.revision; models.value=state.models; history.value=state.history
  status.value=state.status; stats.value=state.stats; ready.value=true
}
function importBanners(){
  return run(async()=>{
    for(const [name,channel,path] of [['iOS 横幅','ios','ios-home-recommendations'],['微信横幅','wechat','wechat-home-banners']]){
      const source=data<{appIds?:number[]}>(await instance.get('/admin/website/'+path))
      for(const id of source.appIds || []) if(!cfg.value.entries.some(e=>e.pool===name && e.appId===id))
        cfg.value.entries.push(entry(id,name,channel))
      if(!cfg.value.sections.some(s=>s.key==='banner' && [channel,'all'].includes(s.platform)))
        cfg.value.sections.unshift({...section('banner',name,channel),enabled:false})
    }
    ElMessage.success('已复制到草稿，请在栏目中按需开启')
  })
}
function body(){return {...cfg.value,excluded:parse(excluded.value)}}
function preview(){
  return run(async()=>{ result.value=data<Preview>(await instance.post(endpoint+'/preview',body(),{params:{device:device.value,platform:platform.value,day:day.value}})) })
}
async function save(publish:boolean,restore=0){
  if(publish && !await ElMessageBox.confirm(restore?'将覆盖草稿并重新发布版本 '+restore:'确认发布当前草稿及灰度开关？','发布推荐配置',{type:'warning'}).then(()=>true).catch(()=>false)) return
  await run(async()=>{
    data<number>(await instance.put(endpoint,restore?cfg.value:body(),{params:{revision:revision.value,publish,restore}}))
    await load()
    ElMessage.success(publish?'已发布，等待生成快照':'草稿已保存')
  })
}
onMounted(()=>run(load))
</script>
<style scoped>
.identity{display:flex;align-items:center;gap:8px}.identity img{width:46px;height:46px;object-fit:contain}
main{padding:22px;background:var(--el-bg-color);border-radius:12px}
header,.bar{display:flex;align-items:center;flex-wrap:wrap;gap:14px;margin-bottom:18px}
header{justify-content:space-between}
h2{margin:0 0 6px}
small,p{display:block;color:var(--el-text-color-secondary);line-height:1.7}
.bar .el-select{width:180px}
.el-table .el-input-number{width:94px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:18px}
.grid img{display:block;width:100%;height:130px;object-fit:contain;margin-bottom:8px}
</style>
