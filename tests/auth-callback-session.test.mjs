import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

const source = await readFile(new URL('../src/views/AuthCallback.vue', import.meta.url), 'utf8')
const script = ts.transpile(source.slice(source.indexOf('onMounted(async'), source.indexOf('</script>')), {target:ts.ScriptTarget.ES2022})

for (const mode of ['rejected', 'superseded', 'success']) {
  test('login callback keeps only the verified current session: ' + mode, async () => {
    const userStore = {
      token: 'previous', userInfo: {id:1},
      $reset() { this.token = ''; this.userInfo = null },
      setUserInfo(info) { this.userInfo = info },
    }
    const logs = [], paths = []
    let callback
    const deps = {
      onMounted: fn => {callback = fn}, userStore, clientId:'dashboard', redirectUri:'/callback',
      error:{}, loading:{}, route:{query:{code:'test'}}, router:{replace:path=>paths.push(path)},
      console:{log:(...args)=>logs.push(args),error:(...args)=>logs.push(args)},
      fetchSsoToken: async () => ({code:0,data:{accessToken:'candidate'}}),
      getUserInfo: async () => {
        assert.equal(userStore.userInfo,null)
        if (mode==='rejected') throw Error('rejected')
        if (mode==='superseded') {userStore.token='newer';userStore.userInfo={id:3}}
        return {code:0,data:{id:2}}
      },
    }
    new Function(...Object.keys(deps),script)(...Object.values(deps))
    await callback()
    assert.deepEqual(logs,[])
    assert.equal(userStore.token, {rejected:'',superseded:'newer',success:'candidate'}[mode])
    assert.equal(userStore.userInfo?.id, {rejected:undefined,superseded:3,success:2}[mode])
    assert.deepEqual(paths, mode==='success'?['/']:[])
  })
}
