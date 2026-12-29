#!/bin/sh
# luci-app-log-highlight 1.1.1, standalone installer
set -eu
STATE=/usr/share/log-highlight-beta
MARK="$STATE/standalone"
CONFIG=/etc/config/log-highlight
FILES='/www/luci-static/resources/log-highlight/config-v111.js
/www/luci-static/resources/log-highlight/engine-v111.js
/www/luci-static/resources/log-highlight/extras-v111.js
/www/luci-static/resources/log-highlight/viewer-v111.js
/www/luci-static/resources/view/log-highlight/dmesg-v111.js
/www/luci-static/resources/view/log-highlight/settings-v111.js
/www/luci-static/resources/view/log-highlight/syslog-v111.js
/usr/libexec/rpcd/log-highlight
/usr/share/luci/menu.d/zz-luci-app-log-highlight.json
/usr/share/rpcd/acl.d/luci-app-log-highlight.json'
LEGACY='/www/luci-static/resources/log-highlight/config-v041.js
/www/luci-static/resources/log-highlight/config-v050.js
/www/luci-static/resources/log-highlight/config-v070.js
/www/luci-static/resources/log-highlight/engine-v041.js
/www/luci-static/resources/log-highlight/engine-v070.js
/www/luci-static/resources/log-highlight/engine.js
/www/luci-static/resources/log-highlight/extras-v050.js
/www/luci-static/resources/log-highlight/extras-v070.js
/www/luci-static/resources/log-highlight/viewer-v041.js
/www/luci-static/resources/log-highlight/viewer-v050.js
/www/luci-static/resources/log-highlight/viewer-v070.js
/www/luci-static/resources/log-highlight/viewer.js
/www/luci-static/resources/view/log-highlight/dmesg-v041.js
/www/luci-static/resources/view/log-highlight/dmesg-v050.js
/www/luci-static/resources/view/log-highlight/dmesg-v070.js
/www/luci-static/resources/view/log-highlight/dmesg.js
/www/luci-static/resources/view/log-highlight/settings-v041.js
/www/luci-static/resources/view/log-highlight/settings-v050.js
/www/luci-static/resources/view/log-highlight/settings-v070.js
/www/luci-static/resources/view/log-highlight/settings.js
/www/luci-static/resources/view/log-highlight/syslog-v041.js
/www/luci-static/resources/view/log-highlight/syslog-v050.js
/www/luci-static/resources/view/log-highlight/syslog-v070.js
/www/luci-static/resources/view/log-highlight/syslog.js
/www/luci-static/resources/log-highlight/extras-v090.js
/www/luci-static/resources/log-highlight/engine-v090.js
/www/luci-static/resources/log-highlight/config-v090.js
/www/luci-static/resources/log-highlight/viewer-v090.js
/www/luci-static/resources/view/log-highlight/settings-v090.js
/www/luci-static/resources/view/log-highlight/syslog-v090.js
/www/luci-static/resources/view/log-highlight/dmesg-v090.js
/www/luci-static/resources/log-highlight/config-v100.js
/www/luci-static/resources/log-highlight/engine-v100.js
/www/luci-static/resources/log-highlight/extras-v100.js
/www/luci-static/resources/log-highlight/viewer-v100.js
/www/luci-static/resources/view/log-highlight/dmesg-v100.js
/www/luci-static/resources/view/log-highlight/settings-v100.js
/www/luci-static/resources/view/log-highlight/syslog-v100.js
/www/luci-static/resources/log-highlight/config-v110b1.js
/www/luci-static/resources/log-highlight/engine-v110b1.js
/www/luci-static/resources/log-highlight/extras-v110b1.js
/www/luci-static/resources/log-highlight/viewer-v110b1.js
/www/luci-static/resources/view/log-highlight/dmesg-v110b1.js
/www/luci-static/resources/view/log-highlight/settings-v110b1.js
/www/luci-static/resources/view/log-highlight/syslog-v110b1.js
/www/luci-static/resources/log-highlight/config-v110b2.js
/www/luci-static/resources/log-highlight/engine-v110b2.js
/www/luci-static/resources/log-highlight/extras-v110b2.js
/www/luci-static/resources/log-highlight/viewer-v110b2.js
/www/luci-static/resources/view/log-highlight/dmesg-v110b2.js
/www/luci-static/resources/view/log-highlight/settings-v110b2.js
/www/luci-static/resources/view/log-highlight/syslog-v110b2.js'
fail() { printf '%s\n' "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || fail "Run as root."
installed_pkg() {
    if command -v apk >/dev/null 2>&1; then apk info -e luci-app-log-highlight >/dev/null 2>&1
    elif command -v opkg >/dev/null 2>&1; then opkg status luci-app-log-highlight 2>/dev/null | grep -q '^Status: .* installed'
    else return 1; fi
}
installed_pkg && fail "Package-managed installation detected; uninstall it with the package manager first."
refresh() {
    # Dispatcher hashes menu definitions; rpcd reloads its ACL after restart.
    rm -f /tmp/luci-indexcache* /tmp/luci-modulecache* 2>/dev/null || true
    if [ "${LH_UPDATE:-0}" = 1 ]; then (sleep 3; /etc/init.d/rpcd restart) </dev/null >/dev/null 2>&1 & return; fi
    if [ -x /etc/init.d/rpcd ]; then /etc/init.d/rpcd restart || printf '%s\n' "RPC restart failed; restart rpcd manually."; fi
}
case "${1:-}" in
    --remove)
        [ -f "$MARK" ] || fail "No standalone installation found."
        for f in $FILES $LEGACY; do rm -f "$f"; done
        rm -f "$MARK"
        rmdir "$STATE" 2>/dev/null || true
        refresh
        echo "Removed. Settings retained in $CONFIG."
        exit 0 ;;
    "") ;;
    *) fail "Usage: $0 [--remove]" ;;
esac
[ -d /usr/share/luci/menu.d ] || fail "LuCI not found."
[ -d /www/luci-static/resources/view/status ] || fail "LuCI status module not found."
if [ ! -f "$MARK" ]; then
    for f in $FILES; do
        [ ! -e "$f" ] || fail "File already exists: $f (not overwritten)"
    done
fi
STAGE=$(mktemp -d /tmp/log-highlight.XXXXXX)
COMMITTED=0
INSTALLING=0
UPGRADE=0
[ ! -f "$MARK" ] || UPGRADE=1
HAD_CONFIG=0
[ ! -e "$CONFIG" ] || HAD_CONFIG=1
cleanup() {
    if [ "$INSTALLING" = 1 ] && [ "$COMMITTED" = 0 ]; then
        for f in $FILES; do
            if [ -f "$STAGE/previous$f" ]; then
                cp -p "$STAGE/previous$f" "$f" || true
            else
                rm -f "$f" || true
            fi
            rm -f "$f.lh-new" || true
        done
        [ "$HAD_CONFIG" = 1 ] || rm -f "$CONFIG" || true
        echo "Installation failed; previous files restored." >&2
    fi
    rm -rf "$STAGE"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
write_stage() {
    f="$STAGE$1"
    mkdir -p "$(dirname "$f")"
    cat > "$f"
}
write_stage '/www/luci-static/resources/log-highlight/config-v111.js' <<'LH_FILE_0'
'use strict';
'require rpc';
'require log-highlight.engine-v111 as engine';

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
LH_FILE_0
write_stage '/www/luci-static/resources/log-highlight/engine-v111.js' <<'LH_FILE_1'
'use strict';

const levels = ['emerg','alert','crit','err','warn','notice','info','debug'];
const facilities = ['kern','user','mail','daemon','auth','syslog','lpr','news','uucp','cron','authpriv','ftp','ntp','security','console','cron','local0','local1','local2','local3','local4','local5','local6','local7'];
const palette = {
    coral: ['#b94736','#fc7e63'], red: ['#b02525','#ff6b6b'],
    rose: ['#be185d','#fda4af'], pink: ['#a21caf','#f0abfc'],
    amber: ['#875000','#f5b84a'], orange: ['#b45309','#fb923c'],
    yellow: ['#806000','#facc15'], lime: ['#4d7c0f','#bef264'],
    green: ['#166534','#4ade80'], emerald: ['#047857','#34d399'],
    teal: ['#0f766e','#2dd4bf'], cyan: ['#0e7490','#67e8f9'],
    sky: ['#0369a1','#7dd3fc'], blue: ['#1a5cb5','#6cb4ff'],
    indigo: ['#4338ca','#a5b4fc'], violet: ['#6941a5','#c4b5fd'],
    purple: ['#7e22ce','#d8b4fe'], gray: ['#52525b','#a1a1aa']
};
const ruleColors = Object.keys(palette);
const validColor = v => typeof v === 'string' && (ruleColors.includes(v) || /^#[0-9a-f]{6}$/i.test(v));
const colorPair = v => ruleColors.includes(v) ? palette[v] : validColor(v) ? [v,v] : palette.coral;
const flagNames = ['enabled','levels','ipv4','ipv6','mac','blocked','kernel','rules','events','counters'];

function readSettings(uci) {
    const main = uci.get('log-highlight','main');
    if (!main || typeof main !== 'object') throw new Error('Missing log-highlight.main');
    const flags = Object.fromEntries(flagNames.map(k => [k, String(main[k] ?? '1') !== '0']));
    const rules = uci.sections('log-highlight','rule')
        .filter(r => String(r.enabled ?? '1') !== '0')
        .map(r => ({keyword:String(r.keyword ?? '').slice(0,128),color:r.color}))
        .filter(r => r.keyword.trim() && validColor(r.color));
    return {flags, rules};
}
const builtinDefaults={
    emerg:'red',alert:'red',crit:'red',err:'red',warn:'amber',notice:'blue',info:'default',debug:'gray',
    blocked:'coral',dhcp_success:'green',dhcp_request:'sky',dhcp_nak:'amber',ssh_reset:'amber',
    login:'green',ssh_success:'green',ssh_connection:'violet',wifi_disconnect:'amber',wifi_connect:'green',vpn_verify:'green',
    ipv4:'teal',ipv6:'teal',mac:'violet'
};
const colorDefaults=()=>Object.fromEntries(Object.keys(builtinDefaults).map(k=>[k,'default']));
const validBuiltin=v=>v==='default'||v==='off'||validColor(v);
function builtinColor(colors,key,fallback) {
    const v=colors&&colors[key];
    return v==='off'?'':validColor(v)?v:fallback;
}
function builtinPair(key,value) {
    if(value==='off')return ['#333333','#d1d5db'];
    if(value==='default')value=builtinDefaults[key];
    return value==='default'?['#333333','#d1d5db']:colorPair(value);
}
function defaults() {
    return {flags:Object.fromEntries(flagNames.map(k=>[k,true])),rules:[],colors:colorDefaults(),noise:''};
}
function paletteCSS() {
    const vars = i => ruleColors.map(k => '--lh-p-'+k+':'+palette[k][i]).join(';');
    return '.lh-viewer,.lh-palette{'+vars(0)+'}' +
        '@media(prefers-color-scheme:dark){.lh-viewer,.lh-palette{'+vars(1)+'}}' +
        'html[data-darkmode="true"] .lh-viewer,html[data-theme="dark"] .lh-viewer,html[data-darkmode="true"] .lh-palette,html[data-theme="dark"] .lh-palette{'+vars(1)+'}' +
        'html[data-darkmode="false"] .lh-viewer,html[data-theme="light"] .lh-viewer,html[data-darkmode="false"] .lh-palette,html[data-theme="light"] .lh-palette{'+vars(0)+'}' +
        ['light','dark'].map((mode,i)=>'html body .lh-viewer[data-lh-theme="'+mode+'"],html body .lh-palette[data-lh-theme="'+mode+'"]{'+vars(i)+'}').join('') +
        'html body .lh-viewer[data-lh-theme]{--lh-red:var(--lh-p-red);--lh-green:var(--lh-p-teal);--lh-blue:var(--lh-p-blue);--lh-warn:var(--lh-p-amber);--lh-violet:var(--lh-p-violet);--lh-muted:var(--lh-p-gray);--lh-coral:var(--lh-p-coral)}' +
        ruleColors.map(k=>'.lh-viewer .lh-'+k+',.lh-palette .lh-'+k+'{color:var(--lh-p-'+k+')}').join('') +
        '.lh-palette .lh-err,.lh-palette .lh-crit{color:var(--lh-p-red)}.lh-palette .lh-warn{color:var(--lh-p-amber)}';
}

function fromText(line) {
    const m = line.match(/^(?:\[[^\]\r\n]+\]\s*|[A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4}\s+)?([a-z][a-z0-9]*)\.(emerg|alert|crit|err|warn|warning|notice|info|debug)(?=[:\s]|$)/i);
    return { text: line, facility: m ? m[1].toLowerCase() : '', severity: m ? (m[2].toLowerCase() === 'warning' ? 'warn' : m[2].toLowerCase()) : '' };
}

function kernelLines(text) {
    let last = '';
    return text.split(/\r?\n/).filter(Boolean).map(line => {
        const m = line.match(/^<(\d+|c)>/);
        let severity = '';
        if (m) {
            severity = m[1] === 'c' ? last : levels[Number(m[1]) % 8] || '';
            last = severity;
            line = line.slice(m[0].length);
        }
        const stamp = line.match(/^\[\s*(\d+(?:\.\d+)?)\s*\]/);
        return { text: line, facility: 'kern', severity: severity, time: stamp ? Number(stamp[1]) : null };
    });
}

function valid4(s) {
    return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(s) && s.split('.').every(p => Number(p) <= 255 && (p === '0' || p[0] !== '0'));
}
function valid6(s) {
    s = s.split('%')[0];
    if (!s.includes(':')) return false;
    if (s.includes('.')) {
        const i = s.lastIndexOf(':');
        if (i < 0 || !valid4(s.slice(i+1))) return false;
        s = s.slice(0, i+1) + '0:0';
    }
    const halves = s.split('::');
    if (halves.length > 2) return false;
    const groups = halves.flatMap(h => h ? h.split(':') : []);
    if (!groups.every(g => /^[a-f0-9]{1,4}$/i.test(g))) return false;
    return halves.length === 2 ? groups.length < 8 : groups.length === 8;
}

function tokens(text, opts) {
    const out = [];
    const re = /[a-fA-F0-9:.]+(?:%[0-9a-zA-Z_.-]+)?/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
        let v = m[0], type = '';
        const start = m.index;
        if (start && /[\w.%]/.test(text[start-1])) continue;
        if (/[\w%]/.test(text[start+v.length] || '')) continue;
        v = v.replace(/\.+$/, '');
        const port = v.match(/^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/);
        if (port) v = port[1];
        // MAC before IPv6, including a trailing punctuation colon.
        const mac = v.match(/^((?:[a-f0-9]{2}:){5}[a-f0-9]{2}):?$/i);
        if (mac) { if (opts.mac) { type = 'mac'; v = mac[1]; } }
        else if (opts.ipv4 && valid4(v)) type = 'ipv4';
        else if (opts.ipv6 && valid6(v)) type = 'ipv6';
        if (!type) continue;
        if (start > last) out.push({ text: text.slice(last, start) });
        out.push({ text: v, type: type });
        last = start + v.length;
    }
    if (last < text.length) out.push({text: text.slice(last)});
    return out;
}

function styleOf(entry, options, rules, colors) {
    const c=(key,fallback)=>builtinColor(colors,key,fallback);
    if (!options.enabled) return '';
    // A user-defined rule is always first, even for an actual error.
    if (options.rules) {
        const match = rules.find(r => r.keyword && entry.text.includes(r.keyword) && validColor(r.color));
        if (match) return match.color;
    }
    const severe = ['emerg','alert','crit','err'].includes(entry.severity);
    if (severe && options.levels) return c(entry.severity,entry.severity);
    if (!severe && options.blocked && entry.text.includes('INFRA_PORT_BLOCK:')) return c('blocked','coral');
    if (!severe && options.events !== false) {
        const t = entry.text;
        if (/dnsmasq(?:-dhcp)?(?:\[|:)/i.test(t)) {
            if (/\bDHCP(?:ACK|OFFER)\b/.test(t)) return c('dhcp_success','green');
            if (/\bDHCP(?:REQUEST|DISCOVER|INFORM)\b/.test(t)) return c('dhcp_request','sky');
            if (/\bDHCPNAK\b/.test(t)) return c('dhcp_nak','amber');
        }
        if (/\bdropbear\b/i.test(t) && /Connection reset by peer/i.test(t)) return c('ssh_reset','amber');
        if (/\bluci:\s+accepted login\b/i.test(t)) return c('login','green');
        if (/\bdropbear\b/i.test(t)) {
            if (/Password auth succeeded|Pubkey auth succeeded|Exited normally/i.test(t)) return c('ssh_success','green');
            if (/Child connection from/i.test(t)) return c('ssh_connection','violet');
        }
        if (/\bAP-STA-DISCONNECTED\b/.test(t)) return c('wifi_disconnect','amber');
        if (/\bAP-STA-CONNECTED\b/.test(t)) return c('wifi_connect','green');
        if (/\bopenvpn\b/i.test(t) && /\bVERIFY OK\b/.test(t)) return c('vpn_verify','green');
    }
    return options.levels && levels.includes(entry.severity) ? c(entry.severity,entry.severity) : '';
}

function counts(entries) {
    const c = {total:entries.length,critical:0,errors:0,warnings:0,blocked:0};
    for (const e of entries) {
        if (['emerg','alert','crit'].includes(e.severity)) c.critical++;
        if (['emerg','alert','crit','err'].includes(e.severity)) c.errors++;
        if(e.severity === 'warn') c.warnings++;
        if(e.text.includes('INFRA_PORT_BLOCK:')) c.blocked++;
    }
    return c;
}

function filter(entries, f) {
    return entries.filter(e => {
        if (f.facility && ((e.facility === f.facility) === !!f.notFacility)) return false;
        if (f.severity) {
            const match = f.kernelThreshold
                ? levels.includes(e.severity) && levels.indexOf(e.severity) >= levels.indexOf(f.severity)
                : e.severity === f.severity;
            if (match === !!f.notSeverity) return false;
        }
        if (f.text && (((f.ignoreCase?e.text.toLowerCase().includes(f.text.toLowerCase()):e.text.includes(f.text))) === !!f.notText)) return false;
        if (f.from !== '' || f.to !== '') {
            const inside = e.time != null && (f.from === '' || e.time >= Number(f.from)) && (f.to === '' || e.time <= Number(f.to));
            if (inside === !!f.notRange) return false;
        }
        return true;
    });
}

return L.Class.extend({ builtinDefaults,colorDefaults,validBuiltin,builtinColor,builtinPair, levels, facilities, ruleColors, palette, validColor, colorPair, paletteCSS, readSettings, defaults, counts, fromText, kernelLines, valid4, valid6, tokens, styleOf, filter });
LH_FILE_1
write_stage '/www/luci-static/resources/log-highlight/extras-v111.js' <<'LH_FILE_2'
'use strict';
'require log-highlight.engine-v111 as engine';
'require log-highlight.config-v111 as config';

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
LH_FILE_2
write_stage '/www/luci-static/resources/log-highlight/viewer-v111.js' <<'LH_FILE_3'
'use strict';
'require view';
'require fs';
'require rpc';
'require poll';
'require uci';
'require log-highlight.engine-v111 as engine';
'require log-highlight.config-v111 as settings';
'require log-highlight.extras-v111 as extras';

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
                        : tr('Active rules: ','Активных правил: ')+(enabled?rules.length:0)+tr(' · Matched rows: ',' · Совпавших строк: ')+matched+' · 1.1.1';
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
LH_FILE_3
write_stage '/www/luci-static/resources/view/log-highlight/dmesg-v111.js' <<'LH_FILE_4'
'use strict';
'require log-highlight.viewer-v111 as viewer';
return viewer.make(true);
LH_FILE_4
write_stage '/www/luci-static/resources/view/log-highlight/settings-v111.js' <<'LH_FILE_5'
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
LH_FILE_5
write_stage '/www/luci-static/resources/view/log-highlight/syslog-v111.js' <<'LH_FILE_6'
'use strict';
'require log-highlight.viewer-v111 as viewer';
return viewer.make(false);
LH_FILE_6
write_stage '/etc/config/log-highlight' <<'LH_FILE_7'
config highlight 'main'
	option enabled '1'
	option levels '1'
	option ipv4 '1'
	option ipv6 '1'
	option mac '1'
	option blocked '1'
	option kernel '1'
	option rules '1'
	option events '1'
	option counters '1'
LH_FILE_7
write_stage '/usr/libexec/rpcd/log-highlight' <<'LH_FILE_8'
#!/bin/sh
current=1.1.1
repo=Yrasoff/luci-app-log-highlight
pkg=luci-app-log-highlight
fail() { printf '{"error":"%s"}\n' "$1"; exit 0; }
fetch() {
    (ulimit -f "$3" && wget -T 8 -q -O "$2" "$1") >/dev/null 2>&1 || fail download
    [ -s "$2" ] || fail download
}
main() {
    case "$1:$2" in
        list:) echo '{"check":{"channel":"String"},"install":{"channel":"String","version":"String"}}'; exit 0 ;;
        call:check|call:install) ;;
        *) exit 1 ;;
    esac
    input=$(cat)
    channel=$(jsonfilter -s "$input" -e '@.channel')
    case "$channel" in stable|beta) ;; *) fail channel ;; esac
    if apk info -e "$pkg" >/dev/null 2>&1; then kind=apk
    elif opkg status "$pkg" 2>/dev/null | grep -q '^Status: .* installed'; then kind=ipk
    elif [ -f /usr/share/log-highlight-beta/standalone ]; then kind=sh
    else fail mode; fi
    umask 077
    dir=$(mktemp -d /tmp/log-highlight-update.XXXXXX) || fail storage
    locked=0
    trap 'rm -rf "$dir"; if [ "$locked" = 1 ]; then rmdir /tmp/log-highlight-update.lock; fi' EXIT
    trap 'exit 1' INT TERM HUP
    if [ "$2" = install ]; then
        mkdir /tmp/log-highlight-update.lock 2>/dev/null || fail busy
        locked=1
    fi
    fetch "https://raw.githubusercontent.com/$repo/channels/$channel.txt" "$dir/index" 16
    version=$(head -n 1 "$dir/index")
    case "$channel" in
        stable) pattern='^[0-9]+\.[0-9]+\.[0-9]+$' ;;
        beta) pattern='^[0-9]+\.[0-9]+\.[0-9]+-beta\.[0-9]+$' ;;
    esac
    echo "$version" | grep -Eq "$pattern" || fail index
    pv=$(echo "$version" | sed 's/-beta\./_beta/')-r1
    case "$kind" in
        apk) asset="$pkg-$pv.apk" ;;
        ipk) asset="$pkg"_"$pv"_all.ipk ;;
        sh) asset="install-log-highlight-$version.sh" ;;
    esac
    hash=$(awk -v file="$asset" '$2==file {print $1}' "$dir/index")
    [ "$(printf %s "$hash" | wc -c)" -eq 64 ] || fail index
    case "$hash" in *[!0-9a-f]*) fail index ;; esac
    status=$(awk -v a="$version" -v b="$current" 'BEGIN{
        split(a,x,/[.-]/);split(b,y,/[.-]/)
        for(i=1;i<=3;i++)if(x[i]+0!=y[i]+0){print (x[i]+0>y[i]+0?"new":"older");exit}
        if(x[4]!=y[4])print (x[4]==""?"new":"older")
        else print (x[5]+0==y[5]+0?"same":(x[5]+0>y[5]+0?"new":"older"))
    }')
    if [ "$2" = check ]; then
        printf '{"version":"%s","current":"%s","kind":"%s","status":"%s"}\n' "$version" "$current" "$kind" "$status"
        exit 0
    fi
    [ "$status" = new ] && [ "$(jsonfilter -s "$input" -e '@.version')" = "$version" ] || fail changed
    file="$dir/$asset"
    fetch "https://github.com/$repo/releases/download/v$version/$asset" "$file" 4096
    actual=$(sha256sum "$file" | cut -d' ' -f1)
    [ "$actual" = "$hash" ] || fail checksum
    umask 022
    case "$kind" in
        apk) apk --no-network add --allow-untrusted "$file" ;;
        ipk) opkg install "$file" ;;
        sh) LH_UPDATE=1 sh "$file" ;;
    esac >"$dir/result" 2>&1 || fail install
    grep -Fxq "current=$version" /usr/libexec/rpcd/log-highlight || fail install
    echo '{"status":"installed"}'
}
main "$@"
LH_FILE_8
write_stage '/usr/share/luci/menu.d/zz-luci-app-log-highlight.json' <<'LH_FILE_9'
{
  "admin/status/logs/syslog": {
    "title": "System Log",
    "order": 1,
    "action": {
      "type": "view",
      "path": "log-highlight/syslog-v111"
    },
    "depends": {
      "acl": [
        "luci-mod-status-logs"
      ]
    }
  },
  "admin/status/logs/dmesg": {
    "title": "Kernel Log",
    "order": 2,
    "action": {
      "type": "view",
      "path": "log-highlight/dmesg-v111"
    },
    "depends": {
      "acl": [
        "luci-mod-status-logs"
      ]
    }
  },
  "admin/status/logs/highlight": {
    "title": "Log Highlight",
    "order": 3,
    "action": {
      "type": "view",
      "path": "log-highlight/settings-v111"
    },
    "depends": {
      "acl": [
        "luci-app-log-highlight"
      ]
    }
  }
}
LH_FILE_9
write_stage '/usr/share/rpcd/acl.d/luci-app-log-highlight.json' <<'LH_FILE_10'
{
  "luci-app-log-highlight": {
    "description": "Access Log Highlight settings",
    "read": {
      "uci": [
        "log-highlight"
      ],
      "ubus": {
        "uci": [
          "get",
          "changes"
        ]
      }
    },
    "write": {
      "uci": [
        "log-highlight"
      ],
      "ubus": {
        "uci": [
          "set",
          "add",
          "delete",
          "commit",
          "revert",
          "order"
        ]
      }
    }
  },
  "luci-app-log-highlight-update": {
    "description": "Install verified Log Highlight updates from GitHub",
    "write": {
      "ubus": {
        "log-highlight": [
          "check",
          "install"
        ]
      }
    }
  }
}
LH_FILE_10

# Install only our own paths; preserve existing UCI configuration.
mkdir -p "$STATE"
for f in $FILES; do
    if [ -f "$f" ]; then
        mkdir -p "$(dirname "$STAGE/previous$f")"
        cp -p "$f" "$STAGE/previous$f"
    fi
done
INSTALLING=1
for f in $FILES; do
    mkdir -p "$(dirname "$f")"
    cp "$STAGE$f" "$f.lh-new"
    case "$f" in */libexec/rpcd/log-highlight) chmod 755 "$f.lh-new" ;; *) chmod 644 "$f.lh-new" ;; esac
    mv -f "$f.lh-new" "$f"
done
if [ ! -e "$CONFIG" ]; then
    cp "$STAGE$CONFIG" "$CONFIG"
    chmod 644 "$CONFIG"
fi
printf '%s\n' '1.1.1' > "$MARK"
COMMITTED=1
if [ "$UPGRADE" = 1 ]; then for f in $LEGACY; do rm -f "$f"; done; fi
refresh
echo "Installed Log Highlight 1.1.1."
echo "Sign out of LuCI, sign in again, and press Ctrl+F5."
