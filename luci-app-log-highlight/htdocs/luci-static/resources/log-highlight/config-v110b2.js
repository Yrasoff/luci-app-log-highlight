'use strict';
'require rpc';
'require log-highlight.engine-v110b2 as engine';

const NAME='log-highlight';
const get=rpc.declare({object:'uci',method:'get',params:['config'],expect:{values:{}},reject:true});
const changes=rpc.declare({object:'uci',method:'changes',params:['config'],expect:{changes:[]},reject:true});
const set=rpc.declare({object:'uci',method:'set',params:['config','section','values'],reject:true});
const add=rpc.declare({object:'uci',method:'add',params:['config','type','name','values'],expect:{section:''},reject:true});
const order=rpc.declare({object:'uci',method:'order',params:['config','sections'],reject:true});
const del=rpc.declare({object:'uci',method:'delete',params:['config','section'],reject:true});
const commit=rpc.declare({object:'uci',method:'commit',params:['config'],reject:true});
const revert=rpc.declare({object:'uci',method:'revert',params:['config'],reject:true});
const keys=Object.keys(engine.defaults().flags);

const colorKeys=Object.keys(engine.builtinDefaults);
function validNoise(s) {return typeof s==='string'&&s.length<=4096&&s.split(/\r?\n/).length<=50&&s.split(/\r?\n/).every(x=>x.length<=128&&!x.includes('\0'));}
function readNoise(v){try{const s=JSON.parse(v||'""');return validNoise(s)?s:'';}catch(_){return '';}}
function model(values) {
    if(!values || !values.main || values.main['.type']!=='highlight') throw new Error('Missing log-highlight.main');
    const flags=Object.fromEntries(keys.map(k=>[k,String(values.main[k]??'1')!=='0']));
    const rules=Object.entries(values).filter(([,r])=>r && r['.type']==='rule')
        .sort((a,b)=>Number(a[1]['.index']??0)-Number(b[1]['.index']??0))
        .map(([id,r])=>({id,enabled:String(r.enabled??'1')!=='0',keyword:String(r.keyword??''),color:String(r.color??'coral')}));
    const colors=Object.fromEntries(colorKeys.map(k=>[k,engine.validBuiltin(values.main['color_'+k])?values.main['color_'+k]:'default']));
    return {flags,rules,colors,noise:readNoise(values.main.noise_json)};
}
function active(m) {
    return {flags:m.flags,colors:m.colors,noise:m.noise,rules:m.rules.filter(r=>r.enabled&&r.keyword.trim()&&engine.validColor(r.color))
        .map(r=>({keyword:r.keyword,color:r.color}))};
}
function different(a,b) { return JSON.stringify(a)!==JSON.stringify(b); }
async function read() { return model(await get(NAME)); }
async function load() { const state=await read(); const pending=await changes(NAME); return {state,pending:Array.isArray(pending)?pending.length:0}; }
async function save(original,draft) {
    // All editing is local until this explicit operation; never apply other configs.
    const now=await load();
    if(now.pending) throw new Error('Previous pending changes must be saved or discarded first.');
    if(different(now.state,original)) throw new Error('Configuration changed elsewhere; reload settings.');
    if(!different(original,draft)) return original;
    if(draft.rules.some(r=>!r.keyword.trim()||r.keyword.length>128||!engine.validColor(r.color))) throw new Error('Invalid rule.');
    if(!draft.colors||colorKeys.some(k=>!engine.validBuiltin(draft.colors[k]))||!validNoise(draft.noise))throw Error('Invalid built-in color or exclusion list.');
    if(draft.rules.length>100) throw new Error('Too many rules (max 100).');
    const encode=r=>({enabled:r.enabled?'1':'0',keyword:r.keyword,color:r.color});
    const old=new Map(original.rules.map(r=>[r.id,r]));
    const retained=new Map(draft.rules.filter(r=>r.id).map(r=>[r.id,r]));
    if(retained.size!==draft.rules.filter(r=>r.id).length || Array.from(retained.keys()).some(id=>!old.has(id))) throw new Error('Invalid rule IDs.');
    let started=false,committed=false;
    const desiredIDs=[];
    try {
        const flags={};
        for(const k of keys) if(original.flags[k]!==draft.flags[k]) flags[k]=draft.flags[k]?'1':'0';
        for(const k of colorKeys)if(original.colors[k]!==draft.colors[k])flags['color_'+k]=draft.colors[k];
        if(original.noise!==draft.noise)flags.noise_json=JSON.stringify(draft.noise);
        if(Object.keys(flags).length){started=true;await set(NAME,'main',flags);}
        for(const r of original.rules) if(!retained.has(r.id)){started=true;await del(NAME,r.id);}
        for(const r of draft.rules) {
            if(!r.id){started=true;const id=await add(NAME,'rule',null,encode(r));if(!id)throw new Error('Could not create rule');desiredIDs.push(id);}
            else {desiredIDs.push(r.id);if(different(encode(old.get(r.id)),encode(r))){started=true;await set(NAME,r.id,encode(r));}}
        }
        // Preserve the positions and order of non-rule sections.
        const raw=await get(NAME);
        const sorted=Object.entries(raw).sort((a,b)=>Number(a[1]['.index']??0)-Number(b[1]['.index']??0));
        const actual=sorted.filter(([,r])=>r['.type']==='rule').map(([id])=>id);
        if(actual.length!==desiredIDs.length||desiredIDs.some(id=>!actual.includes(id)))throw Error('Rule identifiers changed; reload settings.');
        if(different(actual,desiredIDs)) {
            let i=0;
            const full=sorted.map(([id,r])=>r['.type']==='rule'?desiredIDs[i++]:id);
            started=true;await order(NAME,full);
        }
        if(started){await commit(NAME);committed=true;}
    } catch(e) {
        if(started&&!committed) {
            try { await revert(NAME); } catch(_) {throw new Error(String(e.message||e)+'; reverting staged Log Highlight changes failed. Reload settings.');}
        }
        throw e;
    }
    const confirmed=await load();
    if(confirmed.pending)throw new Error('Pending changes remain after saving. Reload settings.');
    const saved=confirmed.state;
    // Verify committed values without depending on anonymous section IDs.
    const content=m=>({flags:m.flags,rules:m.rules.map(encode),colors:m.colors,noise:m.noise});
    if(different(content(saved),content(draft)))throw new Error('Save verification failed. Reload settings.');
    return saved;
}
async function resolvePending(keep) { if(keep)await commit(NAME);else await revert(NAME);return load(); }
return L.Class.extend({validNoise,model,active,different,read,load,save,resolvePending});
