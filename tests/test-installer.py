import os
import pathlib
import subprocess
import tempfile
import sys
source=pathlib.Path(__file__).resolve().parents[1]/'install-log-highlight.sh'
with tempfile.TemporaryDirectory() as td:
    root=pathlib.Path(td)
    fake=root/'router'; fake.mkdir()
    bindir=root/'bin'; bindir.mkdir()
    (bindir/'id').write_text('#!/bin/sh\necho 0\n')
    (bindir/'id').chmod(0o755)
    for d in ('/usr/share/luci/menu.d','/www/luci-static/resources/view/status','/etc/config','/tmp'):
        (fake / d[1:]).mkdir(parents=True,exist_ok=True)
    native=fake/'www/luci-static/resources/view/status/syslog.js'
    native.write_text('native')
    def prepare(src):
        s=src.read_text()
        for prefix in ['/www/','/usr/libexec/','/usr/share/','/etc/config/','/etc/init.d/','/tmp/luci']:
            s=s.replace(prefix,str(fake)+prefix)
        s=s.replace('[ -d /usr/share/luci/menu.d ]','[ -d '+str(fake)+'/usr/share/luci/menu.d ]').replace('[ -d /www/luci-static/resources/view/status ]','[ -d '+str(fake)+'/www/luci-static/resources/view/status ]')
        return s
    script=root/'test.sh'; script.write_text(prepare(source))
    env={**os.environ,'PATH':str(bindir)+':'+os.environ['PATH']}
    def run(*a): return subprocess.run(['sh',str(script),*a],env=env,check=True,capture_output=True,text=True)
    if len(sys.argv)>1:
        script.write_text(prepare(pathlib.Path(sys.argv[1])));run();script.write_text(prepare(source))
    else:run()
    cfg=fake/'etc/config/log-highlight'; cfg.write_text("config highlight 'main'\n\toption enabled '1'\n\nconfig rule\n\toption keyword 'dnscrypt-proxy'\n\toption color 'green'\n")
    saved_cfg=cfg.read_bytes()
    run()
    assert cfg.read_bytes()==saved_cfg
    assert native.read_text()=='native'
    assert not list(fake.rglob('*-v100.js'))
    assert not list(fake.rglob('*-v110b2.js'))
    assert len(list(fake.rglob('*-v111.js')))==7
    assert (fake/'usr/share/log-highlight-beta/standalone').read_text().strip()=='1.1.1'
    run('--remove')
    assert not list(fake.rglob('*-v111.js'))
    assert cfg.read_bytes()==saved_cfg
    assert native.read_text()=='native'
    assert not (fake/'usr/share/luci/menu.d/zz-luci-app-log-highlight.json').exists()
    assert not (fake/'www/luci-static/resources/log-highlight/viewer.js').exists()
print('PASS: standalone installation, update, uninstall, native file and settings preserved (simulated filesystem)')
