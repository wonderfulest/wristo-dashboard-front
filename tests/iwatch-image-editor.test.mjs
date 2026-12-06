import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import { ref, computed } from 'vue'
function editor(width=1800,height=1000,fail=false) {
  const props={modelValue:{cms:{imageAssetID:'old',previewAssetID:'old-preview'}},assets:[]}, uploads=[], events=[]
  const context={ref,computed,File,IMAGE_WIDTH:1200,IMAGE_HEIGHT:1500,
    defineProps:()=>props,defineEmits:()=> (...e)=>events.push(e),
    loadImage:async()=>({naturalWidth:width,naturalHeight:height}),
    uploadAsset:async file=>{if(fail)throw new Error('Upload failed');uploads.push(file);return {id:'new'}},
    getAssetPreview:async()=>new Blob(['existing'],{type:'image/png'})}
  let source=readFileSync(new URL('../src/views/iwatch/DesignEditor.vue',import.meta.url),'utf8').split('<script setup lang="ts">')[1].split('</script>')[0].replace(/^import .*\n/gm,'')
  source+='\nglobalThis.editor={prepareImage,selectImage,cancelCrop,cropped,crop,uploading,error};'
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context)
  return {...context.editor,props,uploads,events}
}
const file=new File(['image'],'test.png',{type:'image/png'})
test('nonstandard upload waits for crop; cancellation preserves original selection',async()=>{
 const e=editor();await e.prepareImage(file,'imageAssetID');assert.ok(e.crop.value);assert.equal(e.uploading.value,true);assert.equal(e.uploads.length,0)
 e.cancelCrop();assert.equal(e.uploading.value,false);assert.equal(e.props.modelValue.cms.imageAssetID,'old')
})
test('confirmed crop uploads a new file and assigns only the chosen field',async()=>{
 const e=editor();await e.prepareImage(file,'previewAssetID');await e.cropped(file)
 assert.equal(e.props.modelValue.cms.previewAssetID,'new');assert.equal(e.props.modelValue.cms.imageAssetID,'old');assert.equal(e.uploading.value,false)
})
test('standard library image is reused without duplicate upload',async()=>{
 const e=editor(1200,1500);await e.selectImage('existing','imageAssetID');assert.equal(e.props.modelValue.cms.imageAssetID,'existing');assert.equal(e.uploads.length,0)
})
test('nonstandard library image also requires crop',async()=>{
 const e=editor();await e.selectImage('existing','imageAssetID');assert.ok(e.crop.value);assert.equal(e.props.modelValue.cms.imageAssetID,'old')
})
test('failed upload releases busy state and preserves original',async()=>{
 const e=editor(1200,1500,true);await e.prepareImage(file,'imageAssetID');assert.equal(e.uploading.value,false);assert.equal(e.props.modelValue.cms.imageAssetID,'old');assert.match(e.error.value,/Upload failed/)
})
