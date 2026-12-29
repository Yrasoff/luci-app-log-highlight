'use strict';
'require view';
'require fs';
'require rpc';
'require poll';
'require uci';
'require log-highlight.engine-v110b2 as engine';
'require log-highlight.config-v110b2 as settings';
'require log-highlight.extras-v110b2 as extras';

// Read the actual background after LuCI attaches the view, including nested theme panels.
function syncTheme(box,counters) {
    if(typeof getComputedStyle!=='function'||!box.isConnected)return;
    for(let el=box;el;el=el.parentElement){
        const color=getComputedStyle(el).backgroundColor;
        const m=color.match(/^rgba?[(]([0-9.]+),\s*([0-9.]+),\s*([0-9.]+)(?:,\s*([0-9.]+))?[)]/);
        if(!m||(m[4]!=null&&Number(m[4])<0.7))continue;
        const theme=(+m[1]*.2126 + +m[2]*.7152 + +m[3]*.0722)<145?'dark':'light';
        for(const target of [box,counters])if(target.getAttribute('data-lh-theme')!==theme)target.setAttribute('data-lh-theme',theme);
        break;
    }
}
const ru = () => /^ru\b/i.test(document.documentElement.lang || L.env.lang || '');
const tr = (en, rus) => ru() ? rus : en;

const readLog = rpc.declare({
    object: 'log', method: 'read', params: ['lines','stream','oneshot'],
    expect: { log: [] }, reject: true
});
const css = `
.lh-viewer { --lh-red:#b02525; --lh-warn:#875000; --lh-blue:#1a5cb5; --lh-green:#0a7262; --lh-violet:#6941a5; --lh-coral:#b94736; --lh-muted:#5f666f; }
@media (prefers-color-scheme:dark) { .lh-viewer { --lh-red:#ff6b6b; --lh-warn:#f5b84a; --lh-blue:#6cb4ff; --lh-green:#2dd4bf; --lh-violet:#c4b5fd; --lh-coral:#fc7e63; --lh-muted:#9a9fa7; } }
html[data-darkmode="true"] .lh-viewer, html[data-theme="dark"] .lh-viewer { --lh-red:#ff6b6b; --lh-warn:#f5b84a; --lh-blue:#6cb4ff; --lh-green:#2dd4bf; --lh-violet:#c4b5fd; --lh-coral:#fc7e63; --lh-muted:#9a9fa7; }
html[data-darkmode="false"] .lh-viewer, html[data-theme="light"] .lh-viewer { --lh-red:#b02525; --lh-warn:#875000; --lh-blue:#1a5cb5; --lh-green:#0a7262; --lh-violet:#6941a5; --lh-coral:#b94736; --lh-muted:#5f666f; }
.lh-viewer { max-height:none; height:auto; box-sizing:border-box; width:100%; min-width:0; max-width:100%; padding:var(--sp-3,12px); border:1px solid var(--line,#8885); border-radius:var(--r,6px); background:var(--s2,transparent); color:var(--text,inherit); font-family:var(--mono,monospace); font-size:var(--fs-sm,12px); line-height:1.55; white-space:pre-wrap; overflow-wrap:anywhere; overflow-x:auto; }
.lh-emerg,.lh-alert,.lh-crit,.lh-err,.lh-red { color:var(--err-text,var(--err,var(--lh-red))); }
.lh-emerg,.lh-alert,.lh-crit { font-weight:700; }
.lh-warn,.lh-amber { color:var(--warn-text,var(--warn,var(--lh-warn))); }
.lh-notice,.lh-blue { color:var(--info-text,var(--info,var(--lh-blue))); }
.lh-debug { color:var(--text-3,var(--lh-muted)); }
.lh-green,.lh-ipv4,.lh-ipv6 { color:var(--ok-text,var(--ok,var(--lh-green))); }
.lh-violet,.lh-mac { color:var(--lh-violet); }
.lh-coral { color:var(--lh-coral); color:color-mix(in srgb,var(--err,var(--lh-red)) 75%,var(--warn,var(--lh-warn)) 25%); }
.lh-controls { display:flex; flex-wrap:wrap; gap:.5rem; align-items:center; margin-bottom:.65rem; }
.lh-controls label { display:inline-flex; gap:.3rem; align-items:center; }
.lh-controls input[type=number] { width:7rem; }
.lh-advanced{border:1px solid var(--line,#8885);border-radius:6px;padding:.6rem;margin:.5rem 0}
.lh-advanced summary{cursor:pointer;font-weight:600}
.lh-advanced-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:.5rem;margin:.5rem 0}
.lh-advanced-grid textarea{width:100%;min-height:4rem;box-sizing:border-box}
.lh-controls input[type=text] { min-width:10rem; flex:1; }
.lh-stats[hidden] { display:none; }
.lh-stats { display:flex; flex-wrap:wrap; gap:.45rem; align-items:center; margin:.6rem 0; }
.lh-stat { border:1px solid var(--line,#8885); border-radius:var(--r,6px); padding:.3rem .6rem; font-size:var(--fs-sm,12px); }
.lh-stat strong { font-variant-numeric:tabular-nums; }
button.lh-stat { cursor:pointer; background:var(--s2,transparent); text-align:left; }
button.lh-stat[aria-pressed="true"] { outline:2px solid currentColor; outline-offset:1px; }
.lh-actions { display:flex; flex-wrap:wrap; align-items:center; gap:.45rem; margin:.6rem 0; }
.lh-actions label { display:flex; gap:.4rem; align-items:center; }
@media(max-width:600px) {
    .lh-controls input[type=text] { min-width:0; flex:1 1 100%; }
    .lh-controls select { max-width:100%; min-width:0;}
    .lh-actions button,.lh-stat { min-height:40px; }
    .lh-viewer { font-size:12px; padding:8px; }
}
`;

async function fetchEntries(kernel, limit, system) {
    if (kernel) return engine.kernelLines(await fs.exec_direct('/bin/dmesg', ['-r']));
    try {
        const logs = await readLog(limit, false, true);
        if (!Array.isArray(logs)) throw new Error('Invalid log response');
        let fmt;
        const cfg = system || {};
        try {
            fmt = new Intl.DateTimeFormat(undefined, {
                dateStyle:'medium', timeStyle: cfg.clock_timestyle && cfg.clock_timestyle !== '0' ? 'full' : 'long',
                timeZone: cfg.zonename ? cfg.zonename.replace(/ /g,'_') : undefined,
                hourCycle: cfg.clock_hourcycle && cfg.clock_hourcycle !== '0' ? cfg.clock_hourcycle : undefined
            });
        } catch (_) { fmt = new Intl.DateTimeFormat(undefined, {dateStyle:'medium',timeStyle:'long'}); }
        return logs.map(e => {
            const p = Number(e.priority);
            const valid = e.priority != null && Number.isInteger(p) && p >= 0;
            const facility = valid ? engine.facilities[Math.floor(p/8)] || 'unknown' : 'unknown';
            const severity = valid ? engine.levels[p%8] || '' : '';
            const d = new Date(e.time);
            const time = Number.isFinite(d.getTime()) ? fmt.format(d) : '';
            return { text:'[' + time + '] ' + facility + '.' + (severity || 'unknown') + ': ' + String(e.msg ?? ''), facility, severity };
        });
    } catch (e) {
        const raw = await fs.exec_direct('/usr/libexec/syslog-wrapper');
        return raw.split(/\r?\n/).filter(Boolean).map(engine.fromText);
    }
}
function select(options) {
    return E('select', {'class':'cbi-input-select'}, options.map(o=>E('option',{value:o[0]},o[1])));
}
function check(label) {
    const input=E('input',{type:'checkbox','class':'cbi-input-checkbox'});
    return { input, node:E('label',{},[input, label]) };
}
return L.Class.extend({
    make(kernel) {
        return view.extend({
            handleSaveApply:null, handleSave:null, handleReset:null,
            async load() {
                let opts=engine.defaults(), configError='';
                try { opts=settings.active(await settings.read()); }
                catch (e) { configError=String(e.message || e); }
                let system={};
                try { await uci.load('system'); system=uci.sections('system','system')[0] || {}; } catch (_) {}
                let entries=[], error='';
                try { entries=await fetchEntries(kernel,1000,system); } catch (e) { error=String(e.message || e); }
                return {opts,system,entries,error,configError};
            },
            render(data) {
                let entries=data.entries, failure=data.error, busy=false, limit=1000, last='';
                let paused=false, generation=0, selected='total', visibleRows=[];
                const tokenCache=new Map();let addressSignature='';
                function tokenize(line) {
                    const key=JSON.stringify([flags.ipv4,flags.ipv6,flags.mac]);
                    if(key!==addressSignature){tokenCache.clear();addressSignature=key;}
                    if(tokenCache.has(line))return tokenCache.get(line);
                    const tokens=engine.tokens(line,flags);
                    if(tokenCache.size>=6000)tokenCache.delete(tokenCache.keys().next().value);
                    tokenCache.set(line,tokens);return tokens;
                }
                let opts=data.opts, configError=data.configError;
                let flags=Object.assign({},opts.flags);
                if (kernel && !flags.kernel) flags.enabled=false;
                const f={kernelThreshold:kernel,facility:'',severity:'',text:'',from:'',to:'',notFacility:false,notSeverity:false,notText:false,notRange:false};
                const box=E('pre',{'class':'lh-viewer','aria-label':kernel?_('Kernel Log'):_('System Log'),'tabindex':'0'});
                const status=E('p',{'class':'cbi-section-descr'});
                const configStatus=E('p',{'class':'cbi-section-descr'});
                const counters=E('div',{'class':'lh-stats lh-palette'});
                const statsTitle=E('span',{'class':'cbi-section-descr'},tr('After filters:','После фильтров:'));
                counters.appendChild(statsTitle);
                const counterElements={},counterButtons={};
                for(const [key,en,rus,style] of [
                    ['total','Total','Всего',''],
                    ['errors','Errors (incl. critical)','Ошибки (вкл. критические)','lh-err'],
                    ['critical','Critical','Критические','lh-crit'],
                    ['warnings','Warnings','Предупреждения','lh-warn'],
                    ['blocked','Blocked','Блокировки','lh-coral']
                ]) {
                    const value=E('strong',{},'0');
                    const button=E('button',{type:'button','class':'lh-stat '+style,'aria-pressed':String(key==='total')},[tr(en,rus)+': ',value]);
                    button.addEventListener('click',()=>{selected=selected===key?'total':key;draw();});
                    counters.appendChild(button);counterButtons[key]=button;
                    counterElements[key]=value;
                }
                counters.hidden=!flags.counters;
                const facility=select([['',_('Any')],...Array.from(new Set(engine.facilities)).map(x=>[x,x])]);
                const severities=[_('Emergency'),_('Alert'),_('Critical'),_('Error'),_('Warning'),_('Notice'),_('Info'),_('Debug')];
                const severity=select([['',_('Any')],...engine.levels.map((x,i)=>[x,severities[i]])]);
                const text=E('input',{type:'text','class':'cbi-input-text',placeholder:tr('Filter text','Поиск по тексту')});
                const max=E('input',{type:'number',min:'1',max:'5000',value:'1000','class':'cbi-input'});
                const from=E('input',{type:'number',min:'0',step:'0.1',placeholder:'0.0','class':'cbi-input-text'});
                const to=E('input',{type:'number',min:'0',step:'0.1',placeholder:'0.0','class':'cbi-input-text'});
                const notFac=check(_('Not')), notSev=check(_('Not')), notText=check(_('Not')), notRange=check(_('Not')), reverse=check(tr('Reverse order','Обратный порядок'));
                const plain=check(tr('Plain text','Обычный текст'));
                const auto=check(tr('Follow newest','Автопрокрутка'));
                const include=E('textarea',{'class':'cbi-input-textarea',rows:3,maxlength:4096,placeholder:tr('One phrase per line','Одна фраза на строку')});
                const exclude=E('textarea',{'class':'cbi-input-textarea',rows:3,maxlength:4096,placeholder:tr('One phrase per line','Одна фраза на строку')});
                const all=check(tr('Match all include phrases','Все фразы (И)'));
                const ignoreCase=check(tr('Ignore case','Без учёта регистра'));
                const hideBlocks=check(tr('Hide blocks','Скрыть блокировки'));
                const hideDebug=check(tr('Hide debug','Скрыть debug'));
                const useNoise=check(tr('Use saved exclusions','Скрыть настроенный шум'));
                const hidden=E('span',{'class':'cbi-section-descr'});
                const resetFilters=E('button',{type:'button','class':'cbi-button cbi-button-neutral'},tr('Reset filters','Сбросить фильтры'));
                const advanced=E('details',{'class':'lh-advanced'},[
                    E('summary',{},tr('Advanced filters','Расширенные фильтры')),
                    E('div',{'class':'lh-advanced-grid'},[
                        E('div',{},[E('label',{},[tr('Include phrases','Включать фразы'),include])]),
                        E('div',{},[E('label',{},[tr('Exclude phrases','Исключать фразы'),exclude])])
                    ]),
                    E('div',{'class':'lh-controls'},[all.node,ignoreCase.node,hideBlocks.node,hideDebug.node,useNoise.node]),
                    E('p',{'class':'cbi-section-descr'},tr('Include: any phrase by default, or all. Exclude: any phrase (including errors). Noise shortcuts preserve errors and critical events. Literal text only.','Включение: любая фраза (ИЛИ) или все (И). Исключение: любая фраза, включая ошибки. Быстрое скрытие шума сохраняет ошибки и критические события. Поиск по обычному тексту.'))
                ]);
                const atTop=E('button',{'class':'cbi-button cbi-button-neutral'},_('Scroll to tail','scroll to bottom (the tail) of the log file'));
                const atBottom=E('button',{'class':'cbi-button cbi-button-neutral'},_('Scroll to head','scroll to top (the head) of the log file'));
                atTop.addEventListener('click',()=>{auto.input.checked=false;atBottom.scrollIntoView({block:'end'});});
                atBottom.addEventListener('click',()=>{auto.input.checked=false;if(atBottom.blur)atBottom.blur();extras.scrollStart(atBottom);});

                const shown=E('span',{'class':'cbi-section-descr'});
                const actionStatus=E('span',{'class':'cbi-section-descr','role':'status'});
                function follow(){if(reverse.input.checked)extras.scrollStart(atTop);else atBottom.scrollIntoView({block:'end'});}
                auto.input.addEventListener('change',()=>{if(auto.input.checked)follow();});
                function draw(fromRefresh=false) {
                    f.facility=kernel?'':facility.value;
                    f.severity=severity.value;
                    f.text=text.value;
                    f.from=kernel?from.value:'';
                    f.to=kernel?to.value:'';
                    f.notFacility=notFac.input.checked; f.notSeverity=notSev.input.checked;
                    f.notText=notText.input.checked; f.notRange=notRange.input.checked;
                    f.ignoreCase=ignoreCase.input.checked;
                    const base=engine.filter(entries,f);
                    const filtered=extras.advancedFilter(base,{include:include.value,exclude:exclude.value,all:all.input.checked,ignoreCase:f.ignoreCase,hideBlocks:hideBlocks.input.checked,hideDebug:hideDebug.input.checked,noise:useNoise.input.checked?opts.noise:''});
                    const rows=filtered.slice(-limit);
                    const hiddenCount=base.length-filtered.length;
                    hidden.textContent=hiddenCount?tr(' · Hidden by advanced filters: ',' · Скрыто расширенными фильтрами: ')+hiddenCount:'';
                    useNoise.input.disabled=!opts.noise||!opts.noise.trim();
                    if(useNoise.input.disabled)useNoise.input.checked=false;
                    if(!flags.counters)selected='total';
                    const count=engine.counts(rows);
                    for(const k of Object.keys(counterElements)){
                        counterElements[k].textContent=String(count[k]);
                        counterButtons[k].setAttribute('aria-pressed',String(selected===k));
                    }
                    visibleRows=extras.quickFilter(rows,selected);
                    if(reverse.input.checked)visibleRows=visibleRows.slice().reverse();
                    shown.textContent=tr('Displayed: ','Показано: ')+visibleRows.length+' / '+rows.length;
                    const enabled=flags.enabled && !plain.input.checked;
                    const rules=enabled&&flags.rules?opts.rules:[];
                    const matched=rules.length?visibleRows.filter(r=>rules.some(rule=>r.text.includes(rule.keyword))).length:0;
                    configStatus.textContent=configError
                        ? tr('Unable to read highlight configuration; last available settings used: ','Не удалось прочитать настройки подсветки; используются последние доступные настройки: ')+configError
                        : tr('Active rules: ','Активных правил: ')+(enabled?rules.length:0)+tr(' · Matched rows: ',' · Совпавших строк: ')+matched+' · 1.1.0-beta.2';
                    counters.hidden=!flags.counters;
                    const signature=JSON.stringify([enabled,flags,rules,opts.colors,visibleRows.map(r=>[r.text,r.severity])]);
                    status.textContent=failure?tr('Unable to load log: ','Не удалось загрузить журнал: ')+failure:'';
                    if(last===signature) return;
                    const fragment=document.createDocumentFragment();
                    visibleRows.forEach((entry,i)=>{
                        if(i) fragment.appendChild(document.createTextNode('\n'));
                        const style=enabled?engine.styleOf(entry,flags,opts.rules,opts.colors):'';
                        const line=document.createElement('span');
                        if(style && /^#[0-9a-f]{6}$/i.test(style)) line.style.color=style;
                        else if(style) line.className='lh-'+style;
                        if(enabled) {
                            for (const part of tokenize(entry.text)) {
                                const tokenStyle=part.type?engine.builtinColor(opts.colors,part.type,part.type):'';
                                if(tokenStyle) {
                                    const token=document.createElement('span');
                                    if(/^#[0-9a-f]{6}$/i.test(tokenStyle))token.style.color=tokenStyle;
                                    else token.className='lh-'+tokenStyle;
                                    token.textContent=part.text;
                                    line.appendChild(token);
                                } else line.appendChild(document.createTextNode(part.text));
                            }
                        } else line.textContent=entry.text;
                        fragment.appendChild(line);
                    });
                    box.replaceChildren(fragment);
                    last=signature;
                    if(fromRefresh===true&&auto.input.checked)follow();
                }
                async function refresh(manual=false) {
                    if(busy||(paused&&!manual))return;
                    busy=true;const ticket=generation;
                    try{
                        let nextOpts=opts,nextError='';
                        try{nextOpts=settings.active(await settings.read());}
                        catch(e){nextError=String(e.message||e);}
                        const nextEntries=await fetchEntries(kernel,limit,data.system);
                        if(ticket!==generation)return;
                        opts=nextOpts;configError=nextError;flags=Object.assign({},opts.flags);
                        if(kernel&&!flags.kernel)flags.enabled=false;
                        entries=nextEntries;failure='';draw(true);
                    }catch(e){if(ticket===generation){failure=String(e.message||e);draw();}}
                    finally{busy=false;if(ticket!==generation&&!paused)refresh();}
                }
                const pauseBtn=E('button',{type:'button','class':'cbi-button cbi-button-neutral','aria-pressed':'false'},tr('Pause','Пауза'));
                pauseBtn.addEventListener('click',()=>{
                    paused=!paused;generation++;
                    pauseBtn.textContent=paused?tr('Resume','Продолжить'):tr('Pause','Пауза');
                    pauseBtn.setAttribute('aria-pressed',String(paused));
                    actionStatus.textContent=paused?tr('Auto-refresh paused','Автообновление приостановлено'):'';
                    if(!paused)refresh();
                });
                const copyBtn=E('button',{type:'button','class':'cbi-button cbi-button-neutral'},tr('Copy displayed','Копировать'));
                copyBtn.addEventListener('click',async()=>{
                    try{await extras.copyText(extras.plainText(visibleRows));actionStatus.textContent=tr('Copied','Скопировано');}
                    catch(e){actionStatus.textContent=tr('Cannot copy automatically. Select text manually.','Автокопирование недоступно. Выделите текст вручную.');}
                });
                const downloadBtn=E('button',{type:'button','class':'cbi-button cbi-button-neutral'},tr('Download displayed','Скачать журнал'));
                downloadBtn.addEventListener('click',()=>{
                    try{extras.download(extras.plainText(visibleRows),(kernel?'kernel':'syslog')+'-'+extras.fileStamp()+'.txt');actionStatus.textContent='';}
                    catch(e){actionStatus.textContent=tr('Download failed: ','Ошибка скачивания: ')+String(e.message||e);}
                });
                for (const input of [facility,severity,notFac.input,notSev.input,notText.input,notRange.input,reverse.input,plain.input]) input.addEventListener('change',draw);
                for(const input of [all.input,ignoreCase.input,hideBlocks.input,hideDebug.input,useNoise.input])input.addEventListener('change',draw);
                resetFilters.addEventListener('click',()=>{
                    facility.value=severity.value=text.value=from.value=to.value=include.value=exclude.value='';
                    for(const c of [notFac,notSev,notText,notRange,all,ignoreCase,hideBlocks,hideDebug,useNoise])c.input.checked=false;
                    selected='total';draw();
                });
                for (const input of [text,from,to,include,exclude]) input.addEventListener('input',draw);
                max.addEventListener('change',()=>{
                    limit=Math.min(5000,Math.max(1,parseInt(max.value,10)||1000));
                    max.value=String(limit); draw(); refresh();
                });
                const refreshBtn=E('button',{'class':'cbi-button cbi-button-neutral'},tr('Refresh','Обновить'));
                refreshBtn.addEventListener('click',()=>refresh(true));
                const controls=E('div',{'class':'lh-controls'},[
                    ...(!kernel?[notFac.node,E('label',{},[_('facility:'),facility])]:[]),
                    notSev.node,E('label',{},[kernel?tr('Severity (threshold)','Уровень (порог)'):_('severity:'),severity]),
                    ...(kernel?[notRange.node,E('label',{},[tr('From','От'),from]),E('label',{},[tr('To','До'),to])]:[])
                ]);
                draw();
                const recolor=()=>syncTheme(box,counters);
                if(typeof requestAnimationFrame==='function')requestAnimationFrame(recolor);
                let observer=null;
                if(typeof MutationObserver!=='undefined'){
                    observer=new MutationObserver(recolor);
                    for(const el of [document.documentElement,document.body])if(el)observer.observe(el,{attributes:true,attributeFilter:['class','style','data-theme','data-darkmode','data-bs-theme']});
                }
                let seen=false;
                const task=()=> {
                    if(!box.isConnected) { if(seen){poll.remove(task);if(observer)observer.disconnect();} return; }
                    seen=true;recolor();return refresh();
                };
                poll.add(task);
                return E([],[
                    E('style',{},css+engine.paletteCSS()),E('h2',{},kernel?_('Kernel Log'):_('System Log')),
                    E('div',{'class':'cbi-section','id':'content_syslog'},[
                        controls,E('div',{'class':'lh-controls'},[notText.node,text,E('label',{},[tr('Max rows','Макс. строк'),max]),reverse.node,plain.node,refreshBtn,resetFilters]),
                        advanced,
                        status,configStatus,counters,E('div',{},[shown,hidden]),
                        E('div',{'class':'lh-actions'},[pauseBtn,auto.node,copyBtn,downloadBtn,actionStatus]),
                        atTop,box,atBottom
                    ])
                ]);
            }
        });
    }
});
