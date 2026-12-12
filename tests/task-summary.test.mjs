import {test} from 'node:test'
import assert from 'node:assert/strict'
import {taskCount,mailProgress} from '../src/utils/taskSummary.ts'

test('空队列和空工单可显示为零，缺失或错误响应不能显示为零',()=>{
  assert.equal(taskCount({code:0,data:[]},true),0)
  assert.equal(taskCount({code:0,data:{total:0}},false),0)
  assert.equal(taskCount({code:0,data:[{},{}]},true),2)
  for (const response of [{code:1,data:{total:0}},{code:0},{code:0,data:{total:-1}},{code:0,data:{total:null}}]) {
    assert.throws(()=>taskCount(response,false))
  }
  assert.throws(()=>taskCount({code:0,data:{}},true))
})
test('发送进度区分服务接受与送达，不推算未知计数',()=>{
  const text=mailProgress({total:10,sent:8,pending:0,failed:1,uncertain:1})
  assert.match(text,/服务已接受 8/)
  assert.match(text,/发送中 —/)
  assert.match(text,/待发送 0/)
  assert.doesNotMatch(text,/送达|undefined/)
})
