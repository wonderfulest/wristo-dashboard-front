<template>
  <el-dialog v-model="visible" title="Bundle 升级优惠" width="min(640px, 94vw)" :close-on-click-modal="false"
    :show-close="!busy" :close-on-press-escape="!busy" destroy-on-close>
    <div v-loading="busy" style="min-height:100px">
      <template v-if="data">
        <strong>{{ data.email }}</strong>
        <div v-for="h in data.history" :key="h.id" class="record">
          {{ h.createdAt.replace('T',' ').slice(0,16) }} UTC · {{ h.bundleName }} · −{{ usd(h.discount) }}
          <el-tag size="small">{{ h.status === 'SENT' && h.clickedAt ? '已点击' : states[h.status] || h.status }}</el-tag>
        </div>
        <el-empty v-if="!bundle" description="已是会员或暂无包含已购单品的可升级 Bundle" />
        <el-form v-else label-position="top" style="margin-top:18px" :disabled="busy">
          <el-form-item label="升级目标">
            <el-select v-model="form.bundleId" @change="resetMode">
              <el-option v-for="b in data.bundles" :key="b.bundleId" :value="b.bundleId" :label="b.name+' · '+usd(b.price)" />
            </el-select>
          </el-form-item>
          <div class="items">
            <div v-for="i in bundle.items" :key="i.id" class="line">
              <span>{{ i.name }} · #{{ i.appId }}</span><span>{{ i.paid ? usd(i.paid) : '不参与抵扣' }}</span>
            </div>
          </div>
          <p>可抵扣订单实付共 {{ usd(paid) }}，优惠上限为原价的 50%。仅计入可核实的独立美元实付单品订单。</p>
          <el-form-item label="优惠方式">
            <el-radio-group v-model="form.mode">
              <el-radio-button value="credit" :disabled="!paid">已购金额抵扣</el-radio-button>
              <el-radio-button value="percent">百分比减免</el-radio-button>
              <el-radio-button value="flat">固定金额</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item v-if="form.mode==='percent'" label="减免比例（%）">
            <el-input-number v-model="percent" :min="1" :max="50" :precision="0" />
          </el-form-item>
          <el-form-item v-if="form.mode==='flat'" label="减免金额（USD）">
            <el-input-number v-model="flat" :min="0.01" :precision="2" :max="Math.floor(bundle.price/2)/100" />
          </el-form-item>
          <div class="line">
            <el-radio-group v-model="form.days"><el-radio-button v-for="d in [1,3,7,14]" :key="d" :value="d">{{ d }} 天</el-radio-button></el-radio-group>
            <el-select v-model="form.lang" style="width:125px"><el-option value="en" label="英文邮件"/><el-option value="zh" label="中文邮件"/></el-select>
          </div>
          <div v-if="quote" class="preview">
            <div class="line"><span>原价 {{ usd(bundle.price) }} − {{ usd(quote.discount) }}</span><strong>升级价 {{ usd(quote.total) }}</strong></div>
            <p>{{ quote.subject }}</p>
            <iframe sandbox="" :srcdoc="quote.html" title="邮件预览" />
            <div class="line">
              <label for="upgrade-test-email">测试邮箱</label>
              <el-input id="upgrade-test-email" v-model="testEmail" type="email" autocomplete="off"
                placeholder="请输入测试收件邮箱" clearable maxlength="254" style="flex:1;min-width:180px"
                @keydown.enter.prevent="submit(true)" />
              <el-button :loading="testing" :disabled="busy || !testEmail.trim()" @click="submit(true)">发送测试邮件</el-button>
            </div>
            <span class="test-note">测试邮件仅发至填写的邮箱，不创建真实优惠。</span>
          </div>
        </el-form>
      </template>
    </div>
    <template #footer>
      <el-button :disabled="busy" @click="visible=false">关闭</el-button>
      <el-button v-if="bundle" type="primary" :loading="busy && !testing" :disabled="busy" @click="submit(false)">{{ quote ? '确认发送邮件' : '计算并预览邮件' }}</el-button>
    </template>
  </el-dialog>
</template>
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import instance from '@/config/axios'

interface Option { bundleId:number; name:string; price:number; items:{id:number; appId:number; name:string; paid:number}[] }
interface Options { email:string; lang:string; bundles:Option[]; history:{id:string; createdAt:string; bundleName:string; discount:number; status:string; clickedAt?:string}[] }
interface Quote { discount:number; total:number; fingerprint:string; subject:string; html:string }
const states:Record<string,string> = { SENDING:'发送中', SENT:'已发送', FAILED:'发送未确认', EXPIRED:'已过期', CONVERTED:'已升级' }
const visible=ref(false), busy=ref(false), data=ref<Options>(), quote=ref<Quote>()
const form=reactive({bundleId:0,mode:'credit',days:7,lang:'en'})
const percent=ref(20), flat=ref(1)
const bundle=computed(()=>data.value?.bundles.find(b=>b.bundleId===form.bundleId))
const paid=computed(()=>bundle.value?.items.reduce((sum,i)=>sum+i.paid,0) || 0)
const usd=(c:number)=>'$'+(c/100).toFixed(2)
let path=''
function resetMode(){
  form.mode=paid.value?'credit':'percent'
  flat.value=Math.min(1,Math.floor((bundle.value?.price || 0)/2)/100)
}
watch([form,percent,flat],()=>{quote.value=undefined},{flush:'sync'})
async function open(id:number){
  if(busy.value) return
  testEmail.value=''
  data.value=undefined
  quote.value=undefined
  visible.value=busy.value=true
  path='/admin/users/'+id+'/upgrade-'
  try {
    const res=await instance.get<unknown,{data:Options}>(path+'options')
    data.value=res.data
    Object.assign(form,{bundleId:res.data.bundles[0]?.bundleId || 0,days:7,lang:res.data.lang})
    percent.value=20
    resetMode()
  } catch { visible.value=false } finally { busy.value=false }
}
const testing=ref(false), testEmail=ref('')
async function submit(test:boolean){
  if(busy.value || (test && !quote.value)) return
  const toEmail=testEmail.value.trim()
  if(test && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(toEmail)) {
    ElMessage.warning('请填写一个有效的测试邮箱')
    return
  }
  testing.value=test
  busy.value=true
  const value=form.mode==='percent'?percent.value:form.mode==='flat'?Math.round(flat.value*100):0
  const body={...form,value,fingerprint:quote.value?.fingerprint}
  try {
    if(test){
      const res=await instance.post<unknown,{data:string}>(path+'test-send',{input:body,toEmail})
      ElMessage.success('测试邮件已提交发送至 '+res.data)
    } else if(!quote.value){
      quote.value=(await instance.post<unknown,{data:Quote}>(path+'preview',body)).data
    } else {
      await instance.post(path+'send',body)
      ElMessage.success('升级优惠邮件已提交发送')
      visible.value=false
    }
  } catch { if(!test) quote.value=undefined } finally { testing.value=false; busy.value=false }
}
defineExpose({open})
</script>
<style scoped>
.line,.record {display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:8px 0}
.record {color:var(--el-text-color-secondary);font-size:12px}
.items,.preview {background:var(--el-fill-color-light);border-radius:10px;padding:8px 16px;max-height:155px;overflow:auto}
.preview {margin-top:18px;max-height:none}
.preview strong {font-size:18px;color:var(--el-color-primary)}
.test-note {font-size:12px;color:var(--el-text-color-secondary)}
iframe {border:0;background:white;width:100%;height:340px}
</style>
