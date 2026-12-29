from pathlib import Path
src=Path('luci-app-log-highlight')
payload={}
for p in sorted((src/'htdocs').rglob('*')):
    if p.is_file(): payload['/www/'+str(p.relative_to(src/'htdocs'))]=p.read_text()
for p in sorted((src/'root').rglob('*')):
    if p.is_file(): payload['/'+str(p.relative_to(src/'root'))]=p.read_text()
paths=[x for x in payload if x!='/etc/config/log-highlight']
legacy=['/www/luci-static/resources/log-highlight/config-v041.js', '/www/luci-static/resources/log-highlight/config-v050.js', '/www/luci-static/resources/log-highlight/config-v070.js', '/www/luci-static/resources/log-highlight/engine-v041.js', '/www/luci-static/resources/log-highlight/engine-v070.js', '/www/luci-static/resources/log-highlight/engine.js', '/www/luci-static/resources/log-highlight/extras-v050.js', '/www/luci-static/resources/log-highlight/extras-v070.js', '/www/luci-static/resources/log-highlight/viewer-v041.js', '/www/luci-static/resources/log-highlight/viewer-v050.js', '/www/luci-static/resources/log-highlight/viewer-v070.js', '/www/luci-static/resources/log-highlight/viewer.js', '/www/luci-static/resources/view/log-highlight/dmesg-v041.js', '/www/luci-static/resources/view/log-highlight/dmesg-v050.js', '/www/luci-static/resources/view/log-highlight/dmesg-v070.js', '/www/luci-static/resources/view/log-highlight/dmesg.js', '/www/luci-static/resources/view/log-highlight/settings-v041.js', '/www/luci-static/resources/view/log-highlight/settings-v050.js', '/www/luci-static/resources/view/log-highlight/settings-v070.js', '/www/luci-static/resources/view/log-highlight/settings.js', '/www/luci-static/resources/view/log-highlight/syslog-v041.js', '/www/luci-static/resources/view/log-highlight/syslog-v050.js', '/www/luci-static/resources/view/log-highlight/syslog-v070.js', '/www/luci-static/resources/view/log-highlight/syslog.js']
legacy += ['/www/luci-static/resources/log-highlight/extras-v090.js', '/www/luci-static/resources/log-highlight/engine-v090.js', '/www/luci-static/resources/log-highlight/config-v090.js', '/www/luci-static/resources/log-highlight/viewer-v090.js', '/www/luci-static/resources/view/log-highlight/settings-v090.js', '/www/luci-static/resources/view/log-highlight/syslog-v090.js', '/www/luci-static/resources/view/log-highlight/dmesg-v090.js']
legacy += [x.replace('v111','v100') for x in paths if '-v111.js' in x]
legacy += [x.replace('v111','v110b1') for x in paths if '-v111.js' in x]
legacy += [x.replace('v111','v110b2') for x in paths if '-v111.js' in x]
head='''#!/bin/sh
# luci-app-log-highlight 1.1.1, standalone installer
set -eu
STATE=/usr/share/log-highlight-beta
MARK="$STATE/standalone"
CONFIG=/etc/config/log-highlight
FILES='''+ "'"+"\n".join(paths)+"'"+'''
LEGACY='''+ "'"+"\n".join(legacy)+"'"+'''
fail() { printf '%s\\n' "$*" >&2; exit 1; }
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
    if [ -x /etc/init.d/rpcd ]; then /etc/init.d/rpcd restart || printf '%s\\n' "RPC restart failed; restart rpcd manually."; fi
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
'''
body=[]
for i,(path,data) in enumerate(payload.items()):
    delimiter="LH_FILE_"+str(i)
    body.append(f"write_stage '{path}' <<'{delimiter}'\n{data.rstrip()}\n{delimiter}\n")
tail='''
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
printf '%s\\n' '1.1.1' > "$MARK"
COMMITTED=1
if [ "$UPGRADE" = 1 ]; then for f in $LEGACY; do rm -f "$f"; done; fi
refresh
echo "Installed Log Highlight 1.1.1."
echo "Sign out of LuCI, sign in again, and press Ctrl+F5."
'''
Path('install-log-highlight.sh').write_text(head+''.join(body)+tail)
