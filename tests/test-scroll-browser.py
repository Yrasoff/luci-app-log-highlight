"""Optional Chromium integration smoke test: native DOM, nested scroll containers."""
import json, pathlib, os
from playwright.sync_api import sync_playwright
base=pathlib.Path(__file__).resolve().parents[1]/'luci-app-log-highlight/htdocs/luci-static/resources'
source={name:(base/'log-highlight'/f'{name}-v110b2.js').read_text() for name in ('engine','extras','viewer')}
html='''<!doctype html><html lang="ru"><meta charset="utf-8"><style>
body{margin:0;min-height:1800px}.header{position:fixed;top:0;height:40px;background:#888;width:100%;z-index:5}
#panel{height:540px;overflow:auto;margin-top:100px;border:1px solid #ccc}
</style><body><div class="header">Fixed toolbar</div><div id="panel"></div><pre id="result">PENDING</pre><script>
const sources=SOURCE;
const L={Class:{extend:x=>x},env:{lang:'ru'}},view={extend:x=>x},_=x=>x;
function E(tag,attrs={},children=[]){
 if(Array.isArray(tag)){children=attrs;tag='fragment';attrs={};}
 const el=tag==='fragment'?document.createDocumentFragment():document.createElement(tag);
 for(const [k,v] of Object.entries(attrs||{}))el.setAttribute(k,v);
 function append(c){if(Array.isArray(c))c.forEach(append);else if(c!=null)el.append(c instanceof Node?c:document.createTextNode(String(c)));}
 append(children);return el;
}
const engine=new Function('L',sources.engine)(L);
const extras=new Function('L','engine','config',sources.extras)(L,engine,{});
const state=engine.defaults();
const settings={active:x=>x,read:async()=>state};
const rpc={declare:()=>async()=>Array.from({length:250},(_,i)=>({time:Date.now(),priority:i===0?27:30,msg:i===0?'dnscrypt-proxy: error':'INFRA_PORT_BLOCK: SRC=192.0.2.1 event '+i}))};
const uci={load:async()=>{},sections:()=>[{}]},poll={add(){}};
const v=new Function('L','E','_','view','fs','rpc','poll','uci','engine','settings','extras',sources.viewer)(L,E,_,view,{},rpc,poll,uci,engine,settings,extras).make(false);
async function run(){
 const panel=document.querySelector('#panel');panel.append(v.render(await v.load()));
 const buttons=()=>Array.from(panel.querySelectorAll('button')),button=s=>buttons().find(b=>b.textContent===s);
 panel.scrollTop=panel.scrollHeight;window.scrollTo(0,200);
 if(panel.scrollTop<100||window.scrollY<100)throw Error('test failed to create nested scroll');
 button('Scroll to head').click();
 if(panel.scrollTop!==0||window.scrollY!==0)throw Error('scroll not reset: '+panel.scrollTop+' / '+window.scrollY);
 const hide=Array.from(panel.querySelectorAll('label')).find(e=>e.textContent==='Скрыть блокировки').querySelector('input');hide.click();
 if(panel.querySelector('.lh-viewer').textContent.includes('INFRA_PORT_BLOCK'))throw Error('noise still visible');
 if(!panel.querySelector('.lh-viewer').textContent.includes('dnscrypt-proxy'))throw Error('error missing');
 document.querySelector('#result').textContent='PASS_NATIVE_DOM';
}
run().catch(e=>{document.querySelector('#result').textContent='FAIL: '+e.message});
</script>'''.replace('SOURCE',json.dumps(source).replace('</','<\\/'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--disable-dev-shm-usage'])
    for width in (390,1280):
        page=browser.new_page(viewport={'width':width,'height':870})
        page.on('pageerror',lambda e: print(e))
        page.set_content(html)
        page.wait_for_function("document.querySelector('#result').textContent!=='PENDING'",timeout=5000)
        assert page.locator('#result').inner_text()=='PASS_NATIVE_DOM',page.locator('#result').inner_text()
        for color,theme in [('rgb(20,21,24)','dark'),('white','light')]:
            page.evaluate("(c)=>{document.body.style.backgroundColor=c}",color)
            page.wait_for_function("t=>document.querySelector('.lh-viewer').dataset.lhTheme===t",arg=theme,timeout=3000)
        page.close()
    browser.close()
print('PASS: Chromium nested and document scroll reset, filters, dark/light switching, 390/1280px')
