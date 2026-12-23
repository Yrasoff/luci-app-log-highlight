'use strict';
'require view';
'require log-highlight.engine-v090 as engine';
'require log-highlight.config-v090 as config';
'require log-highlight.extras-v090 as extras';

const tr=(en,ru)=>/^ru\b/i.test(document.documentElement.lang||L.env.lang||'')?ru:en;
const labels={
    coral:['Coral','Коралловый'],red:['Red','Красный'],rose:['Rose','Малиновый'],pink:['Pink','Розовый'],
    amber:['Amber','Янтарный'],orange:['Orange','Оранжевый'],yellow:['Yellow','Жёлтый'],lime:['Lime','Лаймовый'],
    green:['Green','Зелёный'],emerald:['Emerald','Изумрудный'],teal:['Teal','Бирюзовый'],cyan:['Cyan','Циан'],
    sky:['Sky blue','Небесный'],blue:['Blue','Синий'],indigo:['Indigo','Индиго'],violet:['Violet','Сиреневый'],
    purple:['Purple','Фиолетовый'],gray:['Gray','Серый']
};
const flagLabels=[
    ['enabled','Enable highlighting','Включить подсветку'],['levels','Severity colors','Выделять уровни важности'],
    ['ipv4','IPv4 addresses','Выделять IPv4-адреса'],['ipv6','IPv6 addresses','Выделять IPv6-адреса'],
    ['mac','MAC addresses','Выделять MAC-адреса'],['blocked','Blocked connections','Выделять INFRA_PORT_BLOCK'],
    ['kernel','Kernel log highlighting','Подсветка журнала ядра'],['rules','Custom rules','Пользовательские правила'],
    ['events','Common network and login events','Выделять DHCP, вход и сетевые события'],['counters','Event counters','Счётчики событий']
];
const builtins=[
    ['emerg','Emergency','Аварийные','kern.emerg: system emergency'],
    ['alert','Alert','Тревоги','kern.alert: alert'],['crit','Critical','Критические','kern.crit: critical error'],
    ['err','Error','Ошибки','daemon.err: connection failed'],['warn','Warning','Предупреждения','daemon.warn: timeout'],
    ['notice','Notice','Уведомления','daemon.notice: service started'],['info','Info','Информация','daemon.info: status'],
    ['debug','Debug','Отладка','daemon.debug: diagnostic data'],
    ['blocked','Firewall blocks','Блокировки','INFRA_PORT_BLOCK: IN=pppoe-wan'],
    ['dhcp_success','DHCP ACK / OFFER','DHCP ACK / OFFER','dnsmasq-dhcp: DHCPACK(br-lan)'],
    ['dhcp_request','DHCP REQUEST / DISCOVER / INFORM','DHCP REQUEST / DISCOVER / INFORM','dnsmasq-dhcp: DHCPREQUEST(br-lan)'],
    ['dhcp_nak','DHCP NAK','DHCP NAK','dnsmasq-dhcp: DHCPNAK(br-lan)'],
    ['ssh_reset','SSH connection reset','SSH: сброс соединения','dropbear: Connection reset by peer'],
    ['login','LuCI login','Вход в LuCI','luci: accepted login on /'],
    ['ssh_success','SSH success / normal exit','SSH: успешный вход / выход','dropbear: Password auth succeeded'],
    ['ssh_connection','SSH connection','SSH: подключение','dropbear: Child connection from'],
    ['wifi_disconnect','Wi-Fi disconnect','Wi-Fi: отключение','hostapd: AP-STA-DISCONNECTED'],
    ['wifi_connect','Wi-Fi connect','Wi-Fi: подключение','hostapd: AP-STA-CONNECTED'],
    ['vpn_verify','OpenVPN verified','OpenVPN: проверка сертификата','openvpn: VERIFY OK'],
    ['ipv4','IPv4','IPv4','192.0.2.1'],['ipv6','IPv6','IPv6','2001:db8::1'],['mac','MAC','MAC','02:00:00:00:00:01']
];
const copy=x=>JSON.parse(JSON.stringify(x));
function btn(label,cls,fn){const b=E('button',{type:'button','class':'cbi-button '+cls},label);b.addEventListener('click',fn);return b;}
function checkbox(value,fn){const el=E('input',{type:'checkbox'});el.checked=value;el.addEventListener('change',()=>fn(el.checked));return el;}
function textInput(value){return E('input',{type:'text','class':'cbi-input-text',value});}
const css=`
.lh-editor *{box-sizing:border-box}
.lh-editor-panel{border:1px solid var(--line,#8885);border-radius:8px;padding:1rem;margin:0 0 1rem}
.lh-editor-panel h3{margin-top:0}
.lh-editor-flag{display:flex;align-items:center;gap:.75rem;padding:.45rem 0}
.lh-rule-card{border:1px solid var(--line,#8885);border-radius:8px;padding:1rem;margin:.75rem 0}
.lh-rule-top,.lh-color-row,.lh-editor-actions{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}
.lh-rule-top input[type=text]{min-width:8rem;flex:1}
.lh-swatches{display:grid;grid-template-columns:repeat(auto-fit,minmax(32px,1fr));gap:5px;max-width:680px;margin:.65rem 0}
.lh-swatch{height:36px;border:2px solid transparent;border-radius:6px;cursor:pointer;min-width:32px}
.lh-swatch[aria-pressed=true]{border:2px solid currentColor;outline:2px solid var(--text,#888);outline-offset:1px}
.lh-preview{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:.6rem;margin-top:.7rem}
.lh-preview pre{font:12px/1.5 monospace;padding:.6rem;border-radius:5px;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid #8885;margin:0}
.lh-editor-actions{justify-content:flex-end;margin-top:1rem}
.lh-builtin-row{border-top:1px solid var(--line,#8885);padding:.5rem 0}
.lh-builtin-row summary{cursor:pointer;display:flex;align-items:center;gap:.5rem;flex-wrap:wrap}
.lh-builtin-row summary:before{content:"▸";margin-right:.25rem}
.lh-builtin-row[open] summary:before{content:"▾"}
.lh-color-dot{display:inline-block;width:1em;height:1em;border:1px solid #888;border-radius:4px}
.lh-noise-input{width:100%;box-sizing:border-box;min-height:6rem}
.lh-editor-message{white-space:pre-wrap}
.lh-rule-controls{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.45rem 0}
.lh-rule-controls button{min-height:32px}
@media(max-width:600px){
 .lh-editor-panel,.lh-rule-card{padding:.65rem}
 .lh-rule-top input[type=text]{min-width:0;flex:1 1 100%;width:100%}
 .lh-swatches{grid-template-columns:repeat(6,minmax(0,1fr))}
 .lh-preview{grid-template-columns:minmax(0,1fr)}
 .lh-rule-controls button,.lh-editor-actions button{min-height:40px}
 .lh-editor-actions{justify-content:flex-start}
}
`;
return view.extend({
    handleSaveApply:null,handleSave:null,handleReset:null,
    async load(){try{return await config.load();}catch(e){return {error:String(e.message||e)};}},
    render(initial){
        if(initial.error)return E('div',{},[E('h2',{},'Log Highlight 0.9.0-rc.1'),E('p',{},tr('Cannot read configuration: ','Не удалось прочитать конфигурацию: ')+initial.error)]);
        let original=copy(initial.state),draft=copy(original),pending=initial.pending,busy=false;
        const root=E('div',{'class':'lh-editor'});
        const flagsPanel=E('div',{'class':'lh-editor-panel'});
        const rulesPanel=E('div',{'class':'lh-editor-panel'});
        const builtinPanel=E('div',{'class':'lh-editor-panel'}),noisePanel=E('div',{'class':'lh-editor-panel'});
        const list=E('div',{}),message=E('p',{'class':'lh-editor-message','role':'status'});
        const pendingPanel=E('div',{'class':'lh-editor-panel'});
        const save=btn(tr('Save settings','Сохранить настройки'),'cbi-button-apply',async()=>run(async()=>{
            original=await config.save(original,draft);draft=copy(original);redraw();message.textContent=tr('Saved and verified.','Настройки сохранены и проверены.');
        }));
        const reset=btn(tr('Cancel edits','Отменить редактирование'),'cbi-button-neutral',()=>{draft=copy(original);redraw();message.textContent=tr('Local edits discarded.','Локальные изменения отменены.');});
        const importFile=E('input',{type:'file',accept:'.json,application/json',style:'display:none'});
        const exportBtn=btn(tr('Export saved settings','Экспорт сохранённых настроек'),'cbi-button-neutral',()=>{
            try{extras.download(extras.backup(original),'log-highlight-settings-'+extras.fileStamp()+'.json','application/json');}
            catch(e){message.textContent=tr('Export failed: ','Ошибка экспорта: ')+String(e.message||e);}
        });
        const importBtn=btn(tr('Import settings','Импорт настроек'),'cbi-button-neutral',()=>importFile.click());
        importFile.addEventListener('change',async()=>{
            const file=importFile.files&&importFile.files[0];importFile.value='';
            if(!file||busy||pending)return;
            try{
                if(file.size>262144)throw Error('Backup exceeds 256 KiB');
                const next=extras.parseBackup(await file.text(),original.rules);
                if(!window.confirm(tr('Replace local draft with imported settings? Nothing is written until Save.','Заменить текущий черновик импортированными настройками? До сохранения ничего не записывается.')))return;
                draft=next;redraw();message.textContent=tr('Imported locally. Review and save.','Настройки загружены в черновик. Проверьте и сохраните.');
            }catch(e){message.textContent=tr('Import failed: ','Ошибка импорта: ')+String(e.message||e);}
        });
        const add=btn(tr('Add rule','Добавить правило'),'cbi-button-add',()=>{if(draft.rules.length>=100)return;draft.rules.push({id:null,enabled:true,keyword:'',color:'coral'});renderRules();sync();});
        function sync(){
            const dirty=config.different(original,draft);
            const invalid=!config.validNoise(draft.noise)||Object.values(draft.colors).some(v=>!engine.validBuiltin(v))||draft.rules.some(r=>!r.keyword.trim()||r.keyword.length>128||!engine.validColor(r.color));
            save.disabled=busy||pending>0||!dirty||invalid;reset.disabled=busy||!dirty;
            add.disabled=busy||draft.rules.length>=100||pending>0;
            pendingPanel.hidden=!pending;
            for(const panel of [flagsPanel,builtinPanel,noisePanel])for(const el of panel.querySelectorAll('input,button,textarea'))el.disabled=busy||pending>0;
            for(const el of list.querySelectorAll('input,button'))el.disabled=busy||pending>0||!!el.lhBoundary;
            importBtn.disabled=busy||pending>0;exportBtn.disabled=busy||pending>0;
            for(const el of pendingPanel.querySelectorAll('button'))el.disabled=busy;
            stateLabel.textContent=dirty?tr('Unsaved local edits','Есть локальные изменения'):tr('No changes','Нет изменений');
        }
        const stateLabel=E('span',{'class':'cbi-section-descr'});
        async function run(action){
            if(busy)return;busy=true;sync();message.textContent=tr('Working…','Выполняется…');
            try{await action();}catch(e){message.textContent=tr('Operation failed: ','Ошибка: ')+String(e.message||e);}
            finally{busy=false;sync();}
        }
        function renderFlags(){
            flagsPanel.replaceChildren(E('h3',{},tr('Highlighting','Подсветка')));
            for(const [key,en,ru] of flagLabels)flagsPanel.appendChild(E('label',{'class':'lh-editor-flag'},[
                checkbox(draft.flags[key],value=>{draft.flags[key]=value;sync();}),tr(en,ru)
            ]));
        }
        function renderNoise(){
            const area=E('textarea',{'class':'lh-noise-input cbi-input-textarea',rows:5,maxlength:4096});area.value=draft.noise;
            const hint=E('p',{'class':'cbi-section-descr'});
            function validate(){hint.textContent=config.validNoise(draft.noise)?tr('Up to 50 phrases, 128 characters each.','До 50 фраз, по 128 символов.'):tr('Invalid list: check length and number of lines.','Превышено ограничение длины или количества строк.');}
            area.addEventListener('input',()=>{draft.noise=area.value;validate();sync();});validate();
            noisePanel.replaceChildren(E('h3',{},tr('Saved noise exclusions','Сохранённые исключения шума')),
                E('p',{},tr('One literal phrase per line. Applied only when the journal’s “Use saved exclusions” is checked. Errors and critical events remain visible.','Одна фраза на строку. Применяется только при включении «Скрыть настроенный шум» в журнале. Ошибки и критические события сохраняются.')),area,hint);
        }
        function renderBuiltins(){
            builtinPanel.replaceChildren(E('h3',{},tr('Built-in colors','Встроенные цвета')),
                E('p',{},tr('Defaults preserve the previous appearance; theme defaults in previews are approximate. Custom rules still win. Without color leaves this event uncolored (addresses inherit the line color).','По умолчанию сохраняется прежний вид; стандартные оттенки в предпросмотре приблизительны. Пользовательские правила важнее. «Без цвета» оставляет событие без подсветки (адреса наследуют цвет строки).')),
                btn(tr('Reset built-in colors','Сбросить встроенные цвета'),'cbi-button-neutral',()=>{draft.colors=engine.colorDefaults();renderBuiltins();sync();}));
            for(const [key,en,ru,sample] of builtins){
                const dot=E('span',{'class':'lh-color-dot'}),name=E('span',{'class':'cbi-section-descr'});
                const code=textInput(draft.colors[key]);code.setAttribute('aria-label',tr('Color code','Код цвета')+' '+tr(en,ru));code.style.maxWidth='10rem';
                const picker=E('input',{type:'color',value:engine.builtinPair(key,draft.colors[key])[1],title:tr('Custom color','Свой цвет')});
                const dark=E('pre',{style:'background:#17191d'},sample),light=E('pre',{style:'background:#fff'},sample);
                const swatches=E('div',{'class':'lh-swatches'}),buttons={};
                function paint(){
                    const v=draft.colors[key],pair=engine.builtinPair(key,v);
                    dot.style.background=pair[1];dark.style.color=pair[1];light.style.color=pair[0];
                    name.textContent=v==='default'?tr('Default','По умолчанию'):v==='off'?tr('No color','Без цвета'):engine.ruleColors.includes(v)?tr(...labels[v]):engine.validBuiltin(v)?v:tr('Invalid color','Неверный цвет');
                    if(engine.validBuiltin(v))picker.value=pair[1];
                    for(const k of engine.ruleColors)buttons[k].setAttribute('aria-pressed',String(v===k));
                }
                function choose(v){draft.colors[key]=v;code.value=v;paint();sync();}
                for(const k of engine.ruleColors){
                    const b=E('button',{type:'button','class':'lh-swatch',title:tr(...labels[k]),'aria-label':tr(...labels[k]),'aria-pressed':'false'});
                    b.style.background=engine.palette[k][1];b.addEventListener('click',()=>choose(k));buttons[k]=b;swatches.appendChild(b);
                }
                code.addEventListener('input',()=>{draft.colors[key]=code.value;paint();sync();});
                picker.addEventListener('input',()=>choose(picker.value));picker.addEventListener('change',()=>choose(picker.value));
                builtinPanel.appendChild(E('details',{'class':'lh-builtin-row'},[
                    E('summary',{},[dot,E('strong',{},tr(en,ru)),name]),
                    swatches,E('div',{'class':'lh-color-row'},[btn(tr('Default','По умолчанию'),'cbi-button-neutral',()=>choose('default')),btn(tr('No color','Без цвета'),'cbi-button-neutral',()=>choose('off')),picker,code]),
                    E('div',{'class':'lh-preview'},[E('div',{},[tr('Dark theme','Тёмная тема'),dark]),E('div',{},[tr('Light theme','Светлая тема'),light])])
                ]));paint();
            }
        }
        function renderRules(){
            list.replaceChildren();
            draft.rules.forEach((rule,index)=>{
                const keyword=textInput(rule.keyword);keyword.placeholder=tr('Keyword','Ключевое слово');
                keyword.setAttribute('maxlength','128');
                const hex=textInput(rule.color);hex.setAttribute('aria-label',tr('Color code','Код цвета'));
                hex.style.maxWidth='10rem';
                const picker=E('input',{type:'color',value:engine.colorPair(rule.color)[1],title:tr('Custom color','Свой цвет')});
                const colorName=E('span',{}),swatches=E('div',{'class':'lh-swatches'});
                const dark=E('pre',{style:'background:#17191d'}),light=E('pre',{style:'background:#fff'});
                const swatchButtons={};
                function paint(){
                    const valid=engine.validColor(rule.color),pair=engine.colorPair(rule.color);
                    const sample='[17:30:01] daemon.info: '+(rule.keyword||tr('KEYWORD','КЛЮЧЕВОЕ СЛОВО'))+': '+tr('example message','пример сообщения');
                    dark.textContent=sample;light.textContent=sample;
                    dark.style.color=pair[1];light.style.color=pair[0];
                    colorName.textContent=valid?(engine.ruleColors.includes(rule.color)?tr(...labels[rule.color]):rule.color):tr('Invalid color','Неверный цвет');
                    for(const k of engine.ruleColors)swatchButtons[k].setAttribute('aria-pressed',String(rule.color===k));
                    if(valid)picker.value=pair[1];
                }
                function choose(value){rule.color=value;hex.value=value;paint();sync();}
                for(const k of engine.ruleColors){
                    const b=E('button',{type:'button','class':'lh-swatch',title:tr(...labels[k]),'aria-label':tr(...labels[k]),'aria-pressed':'false'});
                    b.style.background=engine.palette[k][1];b.addEventListener('click',()=>choose(k));swatchButtons[k]=b;swatches.appendChild(b);
                }
                keyword.addEventListener('input',()=>{rule.keyword=keyword.value;paint();sync();});
                hex.addEventListener('input',()=>{rule.color=hex.value;paint();sync();});
                picker.addEventListener('input',()=>choose(picker.value));
                picker.addEventListener('change',()=>choose(picker.value));
                const remove=btn(tr('Delete','Удалить'),'cbi-button-remove',()=>{draft.rules.splice(index,1);renderRules();sync();});
                const up=btn(tr('↑ Up','↑ Выше'),'cbi-button-neutral',()=>{if(extras.moveRule(draft.rules,index,-1)){renderRules();sync();}});
                const down=btn(tr('↓ Down','↓ Ниже'),'cbi-button-neutral',()=>{if(extras.moveRule(draft.rules,index,1)){renderRules();sync();}});
                up.lhBoundary=index===0;down.lhBoundary=index===draft.rules.length-1;
                const duplicate=btn(tr('Duplicate','Дублировать'),'cbi-button-neutral',()=>{if(draft.rules.length>=100)return;draft.rules.splice(index+1,0,Object.assign({},rule,{id:null}));renderRules();sync();});
                duplicate.lhBoundary=draft.rules.length>=100;
                list.appendChild(E('div',{'class':'lh-rule-card'},[
                    E('div',{'class':'lh-rule-top'},[E('label',{},[checkbox(rule.enabled,v=>{rule.enabled=v;sync();}),tr('Enabled','Включено')]),keyword]),
                    E('div',{'class':'lh-rule-controls'},[E('span',{'class':'cbi-section-descr'},tr('Priority: ','Приоритет: ')+(index+1)),up,down,duplicate,remove]),
                    swatches,E('div',{'class':'lh-color-row'},[colorName,picker,hex]),
                    E('div',{'class':'lh-preview'},[E('div',{},[tr('Dark theme','Тёмная тема'),dark]),E('div',{},[tr('Light theme','Светлая тема'),light])])
                ]));
                paint();
            });
        }
        function renderPending(){
            pendingPanel.replaceChildren(E('p',{},tr('Previous unapplied Log Highlight changes exist. Save or discard them before editing. Other UCI configs are untouched.','Есть старые неприменённые изменения Log Highlight. Сохраните или отмените их перед редактированием. Другие конфигурации UCI не затрагиваются.')));
            for(const keep of [true,false]){
                pendingPanel.appendChild(btn(keep?tr('Save previous changes','Сохранить прежние изменения'):tr('Discard previous changes','Отменить прежние изменения'),'cbi-button-neutral',()=>run(async()=>{
                    if(!keep&&!window.confirm(tr('Discard only pending Log Highlight changes?','Отменить только неприменённые изменения Log Highlight?')))return;
                    const next=await config.resolvePending(keep);original=copy(next.state);draft=copy(original);pending=next.pending;redraw();message.textContent=tr('Done.','Готово.');
                })));
            }
        }
        function redraw(){renderFlags();renderBuiltins();renderNoise();renderRules();renderPending();sync();}
        rulesPanel.appendChild(E('h3',{},tr('Custom rules','Пользовательские правила')));
        rulesPanel.appendChild(E('p',{},tr('First match wins; case-sensitive. Add or delete locally, then save.','Первое совпадение имеет высший приоритет. Учитывается регистр. Добавление и удаление выполняются локально до сохранения.')));
        rulesPanel.appendChild(list);rulesPanel.appendChild(add);
        root.appendChild(E('style',{},css));root.appendChild(E('h2',{},'Log Highlight 0.9.0-rc.1'));
        root.appendChild(pendingPanel);root.appendChild(flagsPanel);root.appendChild(builtinPanel);root.appendChild(noisePanel);root.appendChild(rulesPanel);
        root.appendChild(E('div',{'class':'lh-editor-actions'},[exportBtn,importBtn,importFile,stateLabel,reset,save]));root.appendChild(message);
        redraw();return root;
    }
});
