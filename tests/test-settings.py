from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]/'luci-app-log-highlight/htdocs/luci-static/resources'
lib=(Path(__file__).parent/'test-scroll-browser.py').read_text().split('const L=')[1].split('const extras=')[0]
source={k:next(base.rglob(k+'-v111.js')).read_text() for k in ['engine','settings']}
html="""<!doctype html><html lang="ru"><meta charset="utf-8"><style>body{background:#0d0e10;color:#ddd;font:14px Arial;margin:15px;--s2:#202126;--line:#313238}.lh-editor-panel{background:#16171a}button,input,textarea{background:#222529;color:inherit;padding:8px;border:1px solid #444;border-radius:6px;cursor:pointer}input{accent-color:#c8f135}textarea{width:100%}h2{font-size:19px}</style><body><script>const sources="""+json.dumps(source)+""";
const L="""+lib+"""
const config={validNoise:()=>true,different:(a,b)=>JSON.stringify(a)!==JSON.stringify(b),save:async(a,b)=>{if(window.failSave)throw Error("test");window.saved=structuredClone(b);return saved}};
const rpc={declare:o=>async c=>({version:c==='beta'?'1.1.0-beta.3':'1.0.0',kind:'apk',status:c==='beta'?'new':'older'})};const app=new Function('view','engine','config','extras',sources.settings)(view,engine,config,{});
const state=engine.defaults();
state.flags.ipv6=false;state.colors.ipv6='red';state.colors.ipv4='green';
document.body.append(app.render({state,pending:0}));
</script>"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'))
 for w in [390,1180]:
  p=b.new_page(viewport={'width':w,'height':860});p.set_default_timeout(2200);p.on('pageerror',lambda e: print(e));p.set_content(html)
  check=p.get_by_text("Проверить на GitHub",exact=True);apply=p.get_by_text("Установить",exact=True)
  p.get_by_text("Бета",exact=True).click()
  check.click();assert apply.is_enabled()
  p.get_by_text("Стабильный",exact=True).click();assert apply.is_disabled()
  check.click();assert "1.0.0" in p.locator(".lh-update").inner_text() and apply.is_disabled()
  assert p.locator('.lh-dual button').count()==2
  for i,n in enumerate([8,4,4,3,2]):
   p.locator('.lh-tabs button').nth(i).click()
   assert p.locator('.lh-cats button').count()==n
   assert p.locator('.lh-builtin-row .lh-swatch').count()==18
   assert p.evaluate('document.body.scrollWidth')<=w
  ip=p.locator('.lh-options input').nth(1)
  assert ip.evaluate('e=>e.indeterminate')
  p.locator('.lh-dual button').nth(1).click()
  save=p.get_by_text('Сохранить настройки',exact=True);assert save.is_disabled()
  assert p.evaluate("saved.flags.enabled&&!saved.flags.counters&&saved.flags.ipv4&&!saved.flags.ipv6&&saved.colors.ipv6==='red'&&saved.colors.ipv4==='green'")
  ip.click();p.get_by_title('Фиолетовый').first.click()
  toggle=p.locator('.lh-dual button').first
  toggle.click()
  assert save.is_enabled() and p.evaluate("!saved.flags.enabled&&!saved.flags.ipv6&&saved.colors.ipv4==='green'")
  p.evaluate("window.failSave=true");toggle.click()
  assert toggle.get_attribute('aria-pressed')=='false' and 'Ошибка' in toggle.inner_text()
  p.evaluate("window.failSave=false");toggle.click()
  assert p.evaluate("saved.flags.enabled&&!saved.flags.counters")
  save.click()
  assert p.evaluate("saved.flags.ipv4&&saved.flags.ipv6&&saved.colors.ipv4==='purple'&&saved.colors.ipv6==='purple'")
  p.locator('.lh-dual button').nth(1).click();p.locator('.lh-tabs button').nth(1).click()
  p.screenshot(path='/tmp/settings'+str(w)+'.png',full_page=True)
  p.close()
 b.close()
print('PASS: independent toggles, all groups, legacy mixed IP preservation and explicit merge on mobile and desktop')
