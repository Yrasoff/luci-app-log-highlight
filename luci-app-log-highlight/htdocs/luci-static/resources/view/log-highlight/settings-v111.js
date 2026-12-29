'use strict';
'require view';
'require rpc';
'require log-highlight.engine-v111 as engine';
'require log-highlight.config-v111 as config';
'require log-highlight.extras-v111 as extras';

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
function updates(blocked,lock){
    const api=(method,params)=>rpc.declare({object:'log-highlight',method,params,reject:true});
    const check=api('check',['channel']),install=api('install',['channel','version']);
    const info=E('span',{role:'status',style:'overflow-wrap:anywhere'});
    const channels=['stable','beta'];
    let selected='stable',target=null,working=false;
    try{if(localStorage.getItem('lh.channel')==='beta')selected='beta';}catch(e){}
    const choices=channels.map((key,i)=>btn(i?tr('Beta','Бета'):tr('Stable','Стабильный'),'cbi-button-neutral',()=>{
        selected=key;target=null;info.textContent='';
        try{localStorage.setItem('lh.channel',selected);}catch(e){}
        paint();
    }));
    const refresh=btn(tr('Check GitHub','Проверить на GitHub'),'cbi-button-neutral',()=>execute(false));
    const apply=btn(tr('Install','Установить'),'cbi-button-apply',()=>execute(true));
    function paint(){
        choices.forEach((b,i)=>{
            const on=channels[i]===selected;
            b.setAttribute('aria-pressed',String(on));
            b.style.boxShadow=on?'inset 0 0 0 2px currentColor':'';
            b.disabled=working;
        });
        refresh.disabled=working;apply.disabled=working||!target;
    }
    async function execute(write){
        if(working)return;
        if(write){
            if(!target)return;
            if(blocked()){info.textContent=tr('Save your changes first.','Сначала сохраните изменения.');return;}
            if(!window.confirm(tr('Install ','Установить ')+target+'? '+tr('rpcd will restart. Sign in again.','Будет перезапущен rpcd. Войдите в LuCI заново.')))return;
            lock(true);
        }
        const wanted=target;
        target=null;working=true;paint();
        info.textContent=write?tr('Installing…','Установка…'):tr('Checking…','Проверка…');
        let done=false;
        try{
            const r=write?await install(selected,wanted):await check(selected);
            if(r.error){
                const errors={
                    checksum:tr('SHA-256 mismatch','Не совпала SHA-256'),
                    download:tr('GitHub download failed','Ошибка загрузки с GitHub'),
                    changed:tr('Check again','Проверьте версию повторно'),
                    busy:tr('Update in progress','Уже идёт установка'),
                    mode:tr('Unknown installation type','Неизвестный способ установки'),
                    index:tr('Invalid channel data','Ошибка данных канала'),
                    install:tr('Installation failed','Не удалось подтвердить установку')
                };
                info.textContent=errors[r.error]||r.error;
            }else if(write&&r.status==='installed'){
                done=true;
                info.textContent=tr('Installed ','Установлено ')+wanted+tr('. Sign in again in 5 seconds.','. Через 5 секунд войдите в LuCI заново.');
            }else if(!write&&r.version){
                if(r.status==='new')target=r.version;
                info.textContent=r.kind.toUpperCase()+' · '+r.version+' · '+(target?tr('Update available','Доступно обновление'):r.status==='same'?tr('Up to date','Уже установлена'):tr('Installed version is newer','Установленная версия новее'));
            }else throw Error();
        }catch(e){info.textContent=tr('No RPC response. Sign in again and check the version.','Нет ответа RPC. Войдите снова и проверьте версию.');}
        finally{working=done;if(write&&!done)lock(false);paint();}
    }
    paint();
    return E('div',{'class':'lh-editor-panel lh-update',style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap'},[...choices,refresh,apply,info]);
}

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
 .lh-editor .lh-dual{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.lh-editor .lh-dual button,.lh-editor .lh-tabs button,.lh-editor .lh-cats button{display:flex;align-items:center;gap:8px;cursor:pointer;white-space:normal;height:auto;color:inherit;font:inherit;background:var(--s2,transparent);border:1px solid var(--line,#8886);padding:10px 12px;border-radius:7px;min-width:0;text-align:left;overflow-wrap:anywhere}
.lh-editor .lh-dual button{font-weight:600;min-height:58px;font-size:16px;justify-content:space-between;box-shadow:0 2px 3px #0002}
.lh-editor .lh-dual small{font-size:12px}
.lh-editor .lh-dual button[aria-pressed=true]{background:#293218;color:#cef43c;border-color:#94b434;box-shadow:inset 0 3px 7px #0007;transform:translateY(1px)}
.lh-editor .lh-options,.lh-editor .lh-tabs,.lh-editor .lh-between{display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px}
.lh-editor .lh-options{margin-top:14px}
.lh-editor .lh-options label{margin:0;padding:2px 0;gap:6px;cursor:pointer}
.lh-editor .lh-between{justify-content:space-between}
.lh-editor .lh-between h3{margin:0}
.lh-editor .lh-tabs{margin:10px 0;gap:3px}
.lh-editor .lh-tabs button{border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;padding:8px 11px}
.lh-editor .lh-tabs button[aria-pressed=true]{border-bottom-color:#a1c431;font-weight:bold}
.lh-editor .lh-cats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
.lh-editor .lh-cats button[aria-pressed=true]{border-color:#97bd24;box-shadow:inset 0 0 0 1px #98b52c;background:#9fbb221a}
.lh-editor .lh-cats button:hover,.lh-editor .lh-tabs button:hover{background:#8882}
.lh-editor button:focus-visible{outline:2px solid #93b425;outline-offset:2px}
.lh-editor .lh-color-dot{flex:none;width:12px;height:12px;border-radius:50%;border:1px solid #8886}
.lh-editor .lh-builtin-row{border-top:1px solid var(--line,#8885);padding-top:12px;margin-top:12px}
.lh-editor .lh-builtin-row .lh-swatches{flex:1 1 540px;grid-template-columns:repeat(18,minmax(0,1fr));min-width:0}
.lh-editor .lh-builtin-row .lh-swatch{min-width:0;padding:0;width:100%;height:28px}
.lh-editor .lh-builtin-row .lh-preview pre{max-width:100%;min-width:0}
.lh-editor .lh-builtin-row .lh-preview>div{min-width:0}
.lh-editor .lh-builtin-row .lh-color-row{min-width:0}
.lh-editor .lh-builtin-row input[type=color]{width:48px;height:34px;padding:2px}
@media(max-width:900px){.lh-editor .lh-cats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:680px){
.lh-editor .lh-dual button{font-size:14px;flex-direction:column;justify-content:center;text-align:center;padding:9px 5px}
.lh-editor .lh-builtin-row .lh-swatches{grid-template-columns:repeat(9,minmax(0,1fr))}
.lh-editor .lh-cats button,.lh-editor .lh-tabs button{font-size:12px;padding:8px 6px}
.lh-editor .lh-editor-actions button{white-space:normal;height:auto;max-width:100%}
}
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
        if(initial.error)return E('div',{},[E('h2',{},'Log Highlight 1.1.1'),E('p',{},tr('Cannot read configuration: ','Не удалось прочитать конфигурацию: ')+initial.error)]);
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
        let group=1,selected='blocked';
        const groups=[
            ['Levels','Уровни',engine.levels],
            ['Network','Сеть',['blocked','dhcp_success','dhcp_request','dhcp_nak']],
            ['Login and SSH','Вход и SSH',['ssh_reset','login','ssh_success','ssh_connection']],
            ['Wi-Fi and VPN','Wi-Fi и VPN',['wifi_disconnect','wifi_connect','vpn_verify']],
            ['Addresses','Адреса',['ipv4','mac']]
        ];
        function renderFlags(){
            const dual=E('div',{'class':'lh-dual'}),options=E('div',{'class':'lh-options'});
            flagsPanel.replaceChildren(dual,options);
            for(const [key,en,ru] of flagLabels){
                if(key==='enabled'||key==='counters'){
                    const state=E('small',{}),b=E('button',{type:'button'},[
                        E('span',{},key==='enabled'?tr('Highlighting','Подсветка'):tr(en,ru)),state]);
                    function paintFlag(){b.setAttribute('aria-pressed',String(draft.flags[key]));state.textContent=draft.flags[key]?tr('On','Включено'):tr('Off','Выключено');}
                    b.addEventListener('click',()=>run(async()=>{
                        // Only the clicked switch is committed. Preserve all local edits.
                        const next=copy(original);
                        next.flags[key]=!draft.flags[key];
                        state.textContent=tr('Saving…','Сохранение…');
                        try{
                            original=await config.save(original,next);
                            draft.flags[key]=original.flags[key];
                            message.textContent=tr('Saved.','Сохранено.');
                        }catch(e){
                            paintFlag();
                            state.textContent=tr('Save failed','Ошибка сохранения');
                            throw e;
                        }
                        paintFlag();
                    }));
                    dual.appendChild(b);paintFlag();continue;
                }
                if(key==='ipv6')continue;
                if(key==='ipv4'){
                    const mixed=draft.flags.ipv4!==draft.flags.ipv6;
                    const x=checkbox(draft.flags.ipv4&&draft.flags.ipv6,v=>{draft.flags.ipv4=draft.flags.ipv6=v;note.textContent='';sync();});
                    x.indeterminate=mixed;
                    const note=E('small',{},mixed?tr('Mixed','Раздельно'):'');
                    options.appendChild(E('label',{'class':'lh-editor-flag'},[x,tr('IP addresses (IPv4 and IPv6)','IP-адреса (IPv4 и IPv6)'),note]));continue;
                }
                options.appendChild(E('label',{'class':'lh-editor-flag'},[checkbox(draft.flags[key],value=>{draft.flags[key]=value;sync();}),tr(en,ru)]));
            }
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
            const tabs=E('div',{'class':'lh-tabs'}),cats=E('div',{'class':'lh-cats'});
            function go(g,key){
                if(!engine.validBuiltin(draft.colors[selected])){code.focus();return;}
                group=g;selected=key;renderBuiltins();sync();
            }
            groups.forEach(([en,ru,keys],g)=>{
                const b=btn(tr(en,ru)+' · '+keys.length,'',()=>go(g,keys[0]));
                b.setAttribute('aria-pressed',String(g===group));tabs.appendChild(b);
            });
            const items=builtins.map(x=>x[0]==='ipv4'?['ipv4','IP addresses','IP-адреса','192.0.2.1    2001:db8::1']:x);
            const dots={};
            for(const k of groups[group][2]){
                const [,en,ru]=items.find(x=>x[0]===k);
                const dot=dots[k]=E('span',{'class':'lh-color-dot'});
                dot.style.background=engine.builtinPair(k,draft.colors[k])[1];
                const b=E('button',{type:'button','aria-pressed':String(k===selected)},[dot,E('span',{},tr(en,ru))]);
                b.addEventListener('click',()=>go(group,k));cats.appendChild(b);
            }
            const [key,en,ru,sample]=items.find(x=>x[0]===selected);
            const editor=E('div',{'class':'lh-builtin-row'});
            builtinPanel.replaceChildren(E('div',{'class':'lh-between'},[E('h3',{},tr('Built-in colors','Встроенные цвета')),
                btn(tr('Reset colors','Сбросить цвета'),'cbi-button-neutral',()=>{draft.colors=engine.colorDefaults();renderBuiltins();sync();})]),tabs,cats,editor);
            const dot=dots[key],name=E('span',{'class':'cbi-section-descr'});
            const split=key==='ipv4'&&draft.colors.ipv4!==draft.colors.ipv6;
            const hint=E('p',{'class':'cbi-section-descr'});
            if(split)hint.textContent=tr('Different IP colors. Choosing a color updates both when saved.','Цвета различаются. Выбранный цвет применится к обоим протоколам после сохранения.')+' IPv4: '+draft.colors.ipv4+' · IPv6: '+draft.colors.ipv6;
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
                function choose(v){
                    draft.colors[key]=v;
                    if(key==='ipv4'&&engine.validBuiltin(v)){draft.colors.ipv6=v;hint.textContent='';}
                    code.value=v;paint();sync();
                }
                for(const k of engine.ruleColors){
                    const b=E('button',{type:'button','class':'lh-swatch',title:tr(...labels[k]),'aria-label':tr(...labels[k]),'aria-pressed':'false'});
                    b.style.background=engine.palette[k][1];b.addEventListener('click',()=>choose(k));buttons[k]=b;swatches.appendChild(b);
                }
                code.addEventListener('input',()=>choose(code.value));
                picker.addEventListener('input',()=>choose(picker.value));picker.addEventListener('change',()=>choose(picker.value));
            editor.replaceChildren(E('div',{'class':'lh-between'},[
                E('div',{'class':'lh-color-row'},[E('strong',{},tr(en,ru)),name]),
                E('div',{'class':'lh-color-row'},[btn(tr('Default','По умолчанию'),'cbi-button-neutral',()=>choose('default')),btn(tr('No color','Без цвета'),'cbi-button-neutral',()=>choose('off'))])]),
                hint,E('div',{'class':'lh-color-row'},[swatches,picker,code]),
                E('div',{'class':'lh-preview'},[E('div',{},[dark]),E('div',{},[light])]));
            paint();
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
        root.appendChild(E('style',{},css));root.appendChild(E('h2',{},'Log Highlight 1.1.1'));
        root.appendChild(updates(()=>busy||pending||config.different(original,draft),v=>{busy=v;sync();}));
        root.appendChild(pendingPanel);root.appendChild(flagsPanel);root.appendChild(builtinPanel);root.appendChild(noisePanel);root.appendChild(rulesPanel);
        root.appendChild(E('div',{'class':'lh-editor-actions'},[exportBtn,importBtn,importFile,stateLabel,reset,save]));root.appendChild(message);
        redraw();return root;
    }
});
