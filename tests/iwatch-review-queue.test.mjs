import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { ref, computed, watch } from 'vue'
const fixture = () => ({ revision:7,series:[{id:'winter',name:'冬季',designs:[{id:'new',name:'Snow',cms:{deviceVerified:false}},{id:'done',name:'Approved',cms:{deviceVerified:true}}]},{id:'daily',name:'日常',designs:[{id:'changed',name:'Daily',cms:{deviceVerified:false}}]}] })
function queue(fail=false,partial=false) {
 const context={ref,computed,watch,ElMessage:{success:()=>{}},approveReviews:async(revision,ids,notes,skipFailures)=>{if(fail)throw Error("Draft changed; reload first");if(partial)assert.equal(skipFailures,true);const value=fixture();value.revision=revision+1;for(const series of value.series)for(const design of series.designs)if(ids.includes(design.id) && (!partial || design.id==='new'))design.cms.deviceVerified=true;return {...value,approvedDesignIDs:partial?['new']:ids,failed:partial?[{designID:'changed',name:'Daily',message:'缺少 .watchface 文件'}]:[]}},onMounted:()=>{},useRouter:()=>({push:()=>{}}),getDraft:async()=>{if(fail)throw Error('offline');return fixture()},listAssets:async()=>[]}
 let code=readFileSync(new URL('../src/views/iwatch/ReviewQueue.vue',import.meta.url),'utf8').split('<script setup lang="ts">')[1].split('</script>')[0].replace(/^import .*\n/gm,'')
 code+='\nglobalThis.queue={load,approved,draft,pending,rows,query,seriesID,reviewing,error,ready,loading,selected,openBatch,approveBatch,batchOpen,batchNotes,batchBusy,batchError,batchDesigns,skipFailures,batchResult,missingPackages};'
 vm.runInNewContext(ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context)
 return context.queue
}
test('queue includes pending designs from all series and excludes approved ones',async()=>{
 const q=queue();await q.load();assert.equal(q.pending.value.length,2);assert.equal(q.draft.value.revision,7)
 q.query.value=' snow ';assert.equal(q.rows.value.length,1);assert.equal(q.rows.value[0].design.id,'new')
 q.query.value='日常';assert.equal(q.rows.value[0].design.id,'changed')
 q.query.value='';q.seriesID.value='winter';assert.equal(q.rows.value.length,1)
})
test('approval replaces revision, removes approved design and closes review',async()=>{
 const q=queue();await q.load();q.reviewing.value=q.rows.value[0].design
 const next=fixture();next.revision=8;next.series[0].designs[0].cms.deviceVerified=true
 q.approved(next);assert.equal(q.reviewing.value,null);assert.equal(q.pending.value.length,1);assert.equal(q.draft.value.revision,8)
})
test('load failure is visible and does not show a successful empty queue',async()=>{
 const q=queue(true);await q.load();assert.match(q.error.value,/offline/);assert.equal(q.ready.value,false);assert.equal(q.loading.value,false)
})
test('refresh cannot replace draft underneath an active review',async()=>{
 const q=queue();q.reviewing.value={id:'active'};await q.load();assert.equal(q.draft.value.revision,0)
})

test('Studio designs missing rights stay visible for individual review and cannot be batch approved',async()=>{
 const q=queue();await q.load()
 const design=q.rows.value[0].design
 design.studioUid='studio-id'
 q.selected.value=q.rows.value;q.openBatch()
 assert.equal(q.batchOpen.value,false)
 design.cms.deviceVerified=true
 assert.equal(q.pending.value.length,2)
 design.cms.rightsConfirmed=true
 assert.equal(q.pending.value.length,1)
})
test('batch captures selection, requires notes and removes all approved rows',async()=>{
 const q=queue();await q.load();q.selected.value=q.rows.value;q.openBatch()
 assert.equal(q.batchDesigns.value.length,2);await q.approveBatch();assert.equal(q.draft.value.revision,7)
 q.batchNotes.value='Device and OS checked';await q.approveBatch()
 assert.equal(q.pending.value.length,0);assert.equal(q.draft.value.revision,8);assert.equal(q.batchOpen.value,false);assert.equal(q.selected.value.length,0)
})
test('batch prevents refresh and leaves failed approval open for correction',async()=>{
 const q=queue(true);q.draft.value=fixture();q.selected.value=q.rows.value;q.openBatch()
 await q.load();assert.equal(q.draft.value.revision,7)
 q.batchNotes.value='Device checked';await q.approveBatch()
 assert.match(q.batchError.value,/Draft changed/);assert.equal(q.batchOpen.value,true);assert.equal(q.pending.value.length,2);assert.equal(q.batchBusy.value,false)
})

test('partial approval retains failed rows, result reasons and prevents duplicate submission',async()=>{
 const q=queue(false,true);await q.load();q.selected.value=q.rows.value;q.openBatch()
 assert.equal(q.missingPackages.value.length,2)
 q.skipFailures.value=true;q.batchNotes.value='Device checked';await q.approveBatch()
 assert.equal(q.pending.value.length,1);assert.equal(q.pending.value[0].design.id,'changed')
 assert.equal(q.batchOpen.value,true);assert.match(q.batchResult.value.failed[0].message,/watchface/)
 assert.equal(q.batchResult.value.approvedDesignIDs.length,1)
 await q.approveBatch();assert.equal(q.draft.value.revision,8)
})
