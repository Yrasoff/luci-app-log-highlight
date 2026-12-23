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
