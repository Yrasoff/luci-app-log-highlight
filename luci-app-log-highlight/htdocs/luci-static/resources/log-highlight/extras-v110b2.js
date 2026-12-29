'use strict';
'require log-highlight.engine-v110b2 as engine';
'require log-highlight.config-v110b2 as config';

function quickFilter(rows,key) {
    switch(key) {
    case 'errors':return rows.filter(r=>['emerg','alert','crit','err'].includes(r.severity));
    case 'critical':return rows.filter(r=>['emerg','alert','crit'].includes(r.severity));
    case 'warnings':return rows.filter(r=>r.severity==='warn');
    case 'blocked':return rows.filter(r=>r.text.includes('INFRA_PORT_BLOCK:'));
    default:return rows;
    }
}
const plainText=rows=>rows.map(r=>r.text).join('\n');
const fileStamp=()=>new Date().toISOString().replace(/[:.]/g,'-');
function download(text,name,type='text/plain;charset=utf-8') {
    const url=URL.createObjectURL(new Blob([text],{type}));
    const a=document.createElement('a');
    a.href=url;a.download=name;
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
}
async function copyText(text) {
    if(navigator.clipboard&&window.isSecureContext) {
        try{await navigator.clipboard.writeText(text);return;}catch(_){}
    }
    const el=document.createElement('textarea'),prev=document.activeElement;
    el.value=text;el.setAttribute('readonly','');el.style.cssText='position:fixed;left:-9999px;top:0;';
    document.body.appendChild(el);el.select();
    try { if(!document.execCommand('copy'))throw Error('Clipboard unavailable'); }
    finally {el.remove();if(prev&&prev.focus)prev.focus();}
}
const fields=()=>Object.keys(engine.defaults().flags);
const compactRule=r=>({enabled:r.enabled,keyword:r.keyword,color:r.color});
function backup(model) {
    return JSON.stringify({format:'luci-app-log-highlight',version:2,colors:model.colors,noise:model.noise,flags:Object.fromEntries(fields().map(k=>[k,!!model.flags[k]])),rules:model.rules.map(compactRule)},null,2)+'\n';
}
function parseBackup(text,existing) {
    if(typeof text!=='string'||text.length>262144)throw Error('Backup exceeds 256 KiB');
    const data=JSON.parse(text);
    if(!data||data.format!=='luci-app-log-highlight'||![1,2].includes(data.version)||!data.flags||!Array.isArray(data.rules)||data.rules.length>100)throw Error('Invalid Log Highlight backup');
    const flags={};
    for(const k of fields()){if(typeof data.flags[k]!=='boolean')throw Error('Invalid flag: '+k);flags[k]=data.flags[k];}
    const available=(existing||[]).filter(r=>r.id).slice();
    const rules=data.rules.map(r=>{
        if(!r||typeof r.enabled!=='boolean'||typeof r.keyword!=='string'||!r.keyword.trim()||r.keyword.length>128||!engine.validColor(r.color))throw Error('Invalid rule in backup');
        const i=available.findIndex(x=>x.enabled===r.enabled&&x.keyword===r.keyword&&x.color===r.color);
        const id=i>=0?available.splice(i,1)[0].id:null;
        return {id,enabled:r.enabled,keyword:r.keyword,color:r.color};
    });
    const colors=engine.colorDefaults();let noise='';
    if(data.version===2){
        if(!data.colors||!config.validNoise(data.noise))throw Error('Invalid built-in colors or exclusions');
        for(const k of Object.keys(colors)){if(!engine.validBuiltin(data.colors[k]))throw Error('Invalid built-in color: '+k);colors[k]=data.colors[k];}
        noise=data.noise;
    }
    return {flags,rules,colors,noise};
}
function moveRule(rules,index,delta){
    const target=index+delta;
    if(index<0||index>=rules.length||target<0||target>=rules.length)return false;
    [rules[index],rules[target]]=[rules[target],rules[index]];return true;
}
const terms=s=>String(s||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
function advancedFilter(rows,f) {
    const norm=s=>f.ignoreCase?s.toLowerCase():s;
    const include=terms(f.include).map(norm),exclude=terms(f.exclude).map(norm),noise=terms(f.noise).map(norm);
    return rows.filter(r=>{
        const text=norm(r.text);
        if(include.length&&!(f.all?include.every(q=>text.includes(q)):include.some(q=>text.includes(q))))return false;
        if(exclude.some(q=>text.includes(q)))return false;
        // The noise shortcuts never hide errors/critical entries. Explicit exclusions may.
        const serious=['emerg','alert','crit','err'].includes(r.severity);
        if(!serious&&((f.hideBlocks&&r.text.includes('INFRA_PORT_BLOCK:'))||(f.hideDebug&&r.severity==='debug')||noise.some(q=>text.includes(q))))return false;
        return true;
    });
}
function scrollStart(node){
    // LuCI themes may scroll the document, a nested content panel, or both.
    for(let p=node;p;p=p.parentElement||p.parent){
        if(typeof p.scrollTo==='function')p.scrollTo({top:0,behavior:'instant'});
        else p.scrollTop=0;
    }
    const root=document.scrollingElement||document.documentElement;
    if(root){if(typeof root.scrollTo==='function')root.scrollTo({top:0,behavior:'instant'});else root.scrollTop=0;}
}
return L.Class.extend({advancedFilter,scrollStart,quickFilter,plainText,fileStamp,download,copyText,backup,parseBackup,moveRule});
