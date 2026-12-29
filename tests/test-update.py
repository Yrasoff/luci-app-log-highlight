"""Run actual rpcd script with isolated paths and local GitHub/package fixtures."""
import hashlib, json, os, subprocess, tempfile
from pathlib import Path
src=Path('luci-app-log-highlight/root/usr/libexec/rpcd/log-highlight')
with tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp)
    plugin=d/'rpc'
    script=src.read_text().replace('/tmp/',tmp+'/').replace('/usr/libexec/rpcd/log-highlight',str(plugin)).replace('/usr/share/log-highlight-beta/standalone',str(d/'marker'))
    def stub(name,body):
        f=d/name
        f.write_text('#!/bin/sh\n'+body); f.chmod(0o755)
    stub('jsonfilter', """python3 -c 'import json,sys; print(json.loads(sys.argv[1])[sys.argv[2][2:]])' "$2" "$4" """)
    stub('apk','[ "$MODE" = apk ] || exit 1; [ "$1" = info ] || cp payload rpc')
    stub('opkg','[ "$MODE" = ipk ] || exit 1; if [ "$1" = status ]; then echo "Status: install ok installed"; else cp payload rpc; fi')
    stub('wget','case "$6" in */"$CHANNEL".txt) cp index "$5";; */"$ASSET") cp payload "$5";; *) exit 1;; esac')
    def run(channel,version,method='check',expected=None,bad=False):
        plugin.write_text(script)
        pv=version.replace('-beta.','_beta')+'-r1'
        asset={'apk':f'luci-app-log-highlight-{pv}.apk','ipk':f'luci-app-log-highlight_{pv}_all.ipk','sh':f'install-log-highlight-{version}.sh'}[mode]
        payload=d/'payload'
        payload.write_text(f'echo current={version} > rpc\nexit 0\ncurrent={version}\n')
        digest='0'*64 if bad else hashlib.sha256(payload.read_bytes()).hexdigest()
        (d/'index').write_text(f'{version}\n{digest}  {asset}\n')
        env=dict(os.environ,PATH=tmp+':'+os.environ['PATH'],CHANNEL=channel,MODE=mode,ASSET=asset)
        data=json.dumps(dict(channel=channel,version=expected or version))
        out=subprocess.check_output(['sh','rpc','call',method],input=data,text=True,cwd=d,env=env)
        r=json.loads(out)
        if r.get('status')!='installed': assert plugin.read_text()==script
        return r.get('status',r.get('error'))
    (d/'marker').touch()
    for mode in ('apk','ipk','sh'):
        v='1.1.0-beta.10'
        assert run('stable','1.0.0')=='older'
        assert run('stable','1.0.0','install')=='changed'
        assert run('beta','1.1.0-beta.2')=='same'
        assert run('stable',v)=='index'
        assert run('beta','1.1.0')=='index'
        assert run('beta',v)=='new'
        assert run('beta',v,'install','1.1.0-beta.3')=='changed'
        assert run('beta',v,'install',bad=True)=='checksum'
        assert run('beta',v,'install')=='installed'
        assert run('stable','1.1.0','install')=='installed'
print('PASS: channel and version checks, checksum, mocked apk/ipk/standalone installation')
