const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const base=path.join(__dirname,'../luci-app-log-highlight/htdocs/luci-static/resources/log-highlight');
const L={Class:{extend:x=>x}};
const engine=new Function('L',fs.readFileSync(path.join(base,'engine-v110b2.js'),'utf8'))(L);
const copy=x=>JSON.parse(JSON.stringify(x));
let persisted={main:{'.type':'highlight',enabled:'1'},cfg01:{'.type':'rule','.index':1,enabled:'1',keyword:'dnscrypt-proxy',color:'green'}};
let current=copy(persisted),pending=[],calls=[],seq=2;
const rpc={declare:({method})=>async(...args)=>{
    calls.push([method,...args]);assert.equal(args[0],'log-highlight');
    if(method==='get')return copy(current);
    if(method==='changes')return copy(pending);
    if(method==='set'){Object.assign(current[args[1]],args[2]);pending.push('set');return 0;}
    if(method==='add'){const id='cfg0'+seq++;current[id]={'.type':'rule','.index':seq,...args[3]};pending.push('add');return id;}
    if(method==='delete'){delete current[args[1]];pending.push('delete');return 0;}
    if(method==='order'){args[1].forEach((id,index)=>current[id]['.index']=index);pending.push('order');return 0;}
    if(method==='commit'){persisted=copy(current);pending=[];return 0;}
    if(method==='revert'){current=copy(persisted);pending=[];return 0;}
    throw Error(method);
}};
const config=new Function('L','rpc','engine',fs.readFileSync(path.join(base,'config-v110b2.js'),'utf8'))(L,rpc,engine);
(async()=>{
 let {state}=await config.load();assert.equal(config.active(state).rules[0].color,'green');
 assert.deepEqual(state.colors,engine.colorDefaults());assert.equal(state.noise,'');
 let draft=copy(state);draft.rules.push({id:null,enabled:true,keyword:'test',color:'blue'});draft.rules.pop();
 calls=[];await config.save(state,draft);assert(!calls.some(c=>['add','set','delete','commit'].includes(c[0])));
 draft.rules[0].color='violet';draft.rules.push({id:null,enabled:true,keyword:'accepted login',color:'#AB12CD'});
 calls=[];state=await config.save(state,draft);
 assert.equal(state.rules[0].color,'violet');assert.equal(state.rules[1].color,'#AB12CD');
 assert.deepEqual(calls.filter(c=>['set','add','delete','commit'].includes(c[0])).map(c=>c[0]),['set','add','commit']);
 assert.equal(persisted.cfg01.color,'violet');
 draft=copy(state);draft.rules.reverse();calls=[];state=await config.save(state,draft);
 assert.equal(state.rules[0].keyword,'accepted login');
 assert.equal(state.rules[1].keyword,'dnscrypt-proxy');
 assert.deepEqual(calls.filter(c=>['set','add','delete','order','commit'].includes(c[0])).map(c=>c[0]),['order','commit']);
 // Restore the order for the following deletion and pending tests.
 draft=copy(state);draft.rules.reverse();state=await config.save(state,draft);
 draft=copy(state);draft.rules.pop();calls=[];state=await config.save(state,draft);assert.equal(state.rules.length,1);
 assert.deepEqual(calls.filter(c=>['set','add','delete','commit'].includes(c[0])).map(c=>c[0]),['delete','commit']);
 draft=copy(state);draft.colors.blocked='purple';draft.colors.err='#123456';draft.colors.ipv4='off';draft.noise='dnscrypt-proxy\nINFRA_PORT_BLOCK:';
 calls=[];state=await config.save(state,draft);
 assert.deepEqual(state.colors,draft.colors);assert.equal(state.noise,draft.noise);
 assert.deepEqual(calls.filter(c=>['set','add','delete','order','commit'].includes(c[0])).map(c=>c[0]),['set','commit']);
 assert.equal(persisted.main.color_blocked,'purple');assert.equal(JSON.parse(persisted.main.noise_json),draft.noise);
 draft=copy(state);draft.colors.err='red;display:none';await assert.rejects(config.save(state,draft),/Invalid built-in/);
 draft=copy(state);draft.noise='a'.repeat(129);await assert.rejects(config.save(state,draft),/Invalid built-in/);
 current.cfg01.color='red';pending=['set'];
 await assert.rejects(config.save(state,state),/Previous pending/);
 await config.resolvePending(false);assert.equal((await config.read()).rules[0].color,'violet');
 assert.equal(engine.styleOf(engine.fromText('[date] daemon.notice: dnscrypt-proxy: message'),config.active(state).flags,config.active(state).rules),'violet');
 console.log('PASS: 1.1.0-beta.2 RPC no-op, scoped save, priority ordering, pending changes');
})().catch(e=>{console.error(e);process.exit(1)});
