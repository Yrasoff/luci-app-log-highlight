const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.join(__dirname,'../luci-app-log-highlight/htdocs/luci-static/resources');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');

class El {
 constructor(tag,attrs={},children=[]){this.tag=tag;this.attrs=attrs;this.className=attrs.class||'';this.value=attrs.value||'';this.style={};this.children=[];this.handlers={};this.parent=null;this.checked=false;this.text='';this.isConnected=true;this.appendChild(children);}
 appendChild(child){
   if(Array.isArray(child))child.forEach(c=>this.appendChild(c));
   else if(child instanceof El){if(child.tag==='fragment')child.children.forEach(c=>this.appendChild(c));else{child.parent=this;this.children.push(child);}}
   else if(child!=null){const t=new El('#text');t.text=String(child);t.parent=this;this.children.push(t);}
 }
 replaceChildren(...children){this.text='';this.children=[];this.appendChild(children);}
 set textContent(v){this.text=String(v);this.children=[];}
 get textContent(){return this.text+this.children.map(c=>c.textContent).join('');}
 setAttribute(k,v){this.attrs[k]=String(v);}
 matches(query){if(query.includes(','))return query.split(',').some(q=>this.matches(q.trim()));if(query.startsWith('.'))return this.className.split(' ').includes(query.slice(1));return this.tag===query;}
 querySelectorAll(query){let r=[];for(const c of this.children){if(c.matches(query))r.push(c);r.push(...c.querySelectorAll(query));}return r;}
 querySelector(query){return this.querySelectorAll(query)[0]||null;}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
 dispatchEvent(event){for(const fn of this.handlers[event.type]||[])fn(event);if(event.bubbles&&this.parent)this.parent.dispatchEvent(event);return true;}
 scrollIntoView(){}
}
global.E=(tag,attrs,children)=>Array.isArray(tag)?new El('fragment',{},attrs):new El(tag,attrs,children);
global.L={Class:{extend:x=>x},env:{lang:'ru'}};
global._=x=>x;
global.document={documentElement:{lang:'ru'},createDocumentFragment:()=>new El('fragment'),createElement:t=>new El(t),createTextNode:t=>{const e=new El('#text');e.text=t;return e;}};
const engine=new Function('L',read('log-highlight/engine-v110b2.js'))(L);
const view={extend:x=>x};
const extras=new Function('engine','config',read('log-highlight/extras-v110b2.js'))(engine,{validNoise:s=>typeof s==='string'&&s.length<=4096});
let copied='',downloaded='';extras.copyText=async t=>{copied=t};extras.download=t=>{downloaded=t};
const uci={load:async()=>{},get:()=>({}),sections:(conf,type)=>type==='rule'?[{keyword:'dnscrypt-proxy',color:'#AB12CD'}]:[]};
let reads=0,pollTask;
const rpc={declare:()=>async()=>{reads++;return [
  {time:Date.now(),priority:27,msg:'dnscrypt-proxy: message'},
  {time:Date.now(),priority:30,msg:'dnsmasq-dhcp[1]: DHCPREQUEST(br-lan) 192.0.2.1'},
  {time:Date.now(),priority:30,msg:'INFRA_PORT_BLOCK: SRC=192.0.2.1'}
]}};

const saved={...engine.defaults(),rules:[{id:'cfg01',enabled:true,keyword:'dnscrypt-proxy',color:'green'}]};
let writes=0,current=JSON.parse(JSON.stringify(saved));
const config={
  load:async()=>({state:JSON.parse(JSON.stringify(current)),pending:0}),
  read:async()=>JSON.parse(JSON.stringify(current)),
  validNoise:s=>typeof s==='string'&&s.length<=4096,
  active:x=>({flags:x.flags,colors:x.colors,noise:x.noise,rules:x.rules.filter(r=>r.enabled).map(r=>({keyword:r.keyword,color:r.color}))}),
  different:(a,b)=>JSON.stringify(a)!==JSON.stringify(b),
  save:async(a,b)=>{writes++;current=JSON.parse(JSON.stringify(b));return current;}
};
const findButton=(root,label)=>root.querySelectorAll('button').find(e=>e.textContent===label);
(async()=>{
 const viewer=new Function('view','fs','rpc','poll','uci','engine','settings','extras',read('log-highlight/viewer-v110b2.js'))(view,{},rpc,{add(t){pollTask=t}},uci,engine,config,extras).make(false);
 const root=viewer.render(await viewer.load());
 const log=root.querySelector('.lh-viewer');
 assert.equal(log.children[0].className,'lh-green');
 assert.match(root.textContent,/Активных правил: 1 · Совпавших строк: 1/);
 assert.match(root.querySelector('.lh-stats').textContent,/Ошибки \(вкл\. критические\): 1/);
 const errorButton=root.querySelectorAll('.lh-stat').find(x=>x.textContent.startsWith('Ошибки'));
 errorButton.dispatchEvent(new Event('click'));assert.equal(errorButton.attrs['aria-pressed'],'true');
 assert.match(root.textContent,/Показано: 1 \/ 3/);
 assert.doesNotMatch(log.textContent,/INFRA_PORT_BLOCK/);
 findButton(root,'Копировать').dispatchEvent(new Event('click'));assert.match(copied,/dnscrypt-proxy/);assert.doesNotMatch(copied,/INFRA_PORT_BLOCK/);
 findButton(root,'Скачать журнал').dispatchEvent(new Event('click'));assert.equal(downloaded,copied);
 errorButton.dispatchEvent(new Event('click'));assert.match(log.textContent,/INFRA_PORT_BLOCK/);
 const pause=findButton(root,'Пауза'),baseline=reads;
 pause.dispatchEvent(new Event('click'));await pollTask();assert.equal(reads,baseline);
 findButton(root,'Обновить').dispatchEvent(new Event('click'));await new Promise(r=>setTimeout(r,0));assert.equal(reads,baseline+1);
 pause.dispatchEvent(new Event('click'));await new Promise(r=>setTimeout(r,0));assert.equal(reads,baseline+2);
 const hide=root.querySelectorAll('label').find(e=>e.textContent==='Скрыть блокировки').querySelector('input');
 hide.checked=true;hide.dispatchEvent(new Event('change'));
 assert.doesNotMatch(log.textContent,/INFRA_PORT_BLOCK/);assert.match(root.textContent,/Скрыто расширенными фильтрами: 1/);
 const incl=root.querySelectorAll('textarea')[0];incl.value='DNSCRYPT';const insensitive=root.querySelectorAll('label').find(e=>e.textContent==='Без учёта регистра').querySelector('input');insensitive.checked=true;insensitive.dispatchEvent(new Event('change'));incl.dispatchEvent(new Event('input'));
 assert.match(log.textContent,/dnscrypt-proxy/);assert.doesNotMatch(log.textContent,/dnsmasq/);
 findButton(root,'Сбросить фильтры').dispatchEvent(new Event('click'));assert.match(log.textContent,/INFRA_PORT_BLOCK/);
 root.scrollTop=500;document.documentElement.scrollTop=500;
 findButton(root,'Scroll to head').dispatchEvent(new Event('click'));assert.equal(root.scrollTop,0);assert.equal(document.documentElement.scrollTop,0);
 const settings=new Function('view','engine','config','extras','rpc',read('view/log-highlight/settings-v110b2.js'))(view,engine,config,extras,rpc);
 const page=settings.render(await settings.load());
 const save=findButton(page,'Сохранить настройки'),add=findButton(page,'Добавить правило');
 assert.equal(save.disabled,true);
 const built=page.querySelectorAll('.lh-builtin-row').find(e=>e.textContent.includes('Блокировки'));
 const sw=built.querySelectorAll('.lh-swatch').find(x=>x.attrs.title==='Фиолетовый');sw.dispatchEvent(new Event('click'));
 assert.equal(sw.attrs['aria-pressed'],'true');assert.equal(save.disabled,false);
 assert.equal(built.querySelectorAll('pre')[0].style.color,engine.palette.purple[1]);
 findButton(built,'По умолчанию').dispatchEvent(new Event('click'));assert.equal(save.disabled,true);
 add.dispatchEvent(new Event('click'));assert.equal(writes,0);
 const last=page.querySelectorAll('.lh-rule-card').at(-1);
 findButton(last,'Удалить').dispatchEvent(new Event('click'));
 assert.equal(page.querySelectorAll('.lh-rule-card').length,1);assert.equal(save.disabled,true);assert.equal(writes,0);
 const card=page.querySelector('.lh-rule-card');
 findButton(card,'Дублировать').dispatchEvent(new Event('click'));assert.equal(page.querySelectorAll('.lh-rule-card').length,2);assert.equal(writes,0);
 const duplicate=page.querySelectorAll('.lh-rule-card')[1];
 findButton(duplicate,'↑ Выше').dispatchEvent(new Event('click'));
 findButton(page.querySelectorAll('.lh-rule-card')[0],'Удалить').dispatchEvent(new Event('click'));assert.equal(save.disabled,true);
 const swatch=page.querySelector('.lh-rule-card').querySelectorAll('.lh-swatch').find(x=>x.attrs.title==='Фиолетовый');
 swatch.dispatchEvent(new Event('click'));
 assert.equal(swatch.attrs['aria-pressed'],'true');assert.equal(save.disabled,false);
 assert.equal(page.querySelector('.lh-rule-card').querySelectorAll('pre')[0].style.color,engine.palette.purple[1]);
 assert.equal(writes,0);save.dispatchEvent(new Event('click'));
 await new Promise(r=>setTimeout(r,0));
 assert.equal(writes,1);assert.equal(current.rules[0].color,'purple');
 console.log('PASS: 1.1.0-beta.2 mocked counter filters, copy/download, pause/manual/resume, duplicate/order/no-op and swatch save');
})().catch(err=>{console.error(err);process.exit(1)});
