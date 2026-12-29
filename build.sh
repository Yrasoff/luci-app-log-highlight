#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
name=luci-app-log-highlight
ver=1.1.0_beta2-r1
out="$PWD/dist"
mkdir -p "$out"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
pkg="$stage/pkg"
mkdir -p "$pkg/www"
cp -R "$name/htdocs/." "$pkg/www/"
cp -R "$name/root/." "$pkg/"
cat > "$stage/refresh" <<'EOF'
#!/bin/sh
[ -z "$IPKG_INSTROOT" ] || exit 0
rm -f /tmp/luci-indexcache* /tmp/luci-modulecache* 2>/dev/null || true
# Log out before installation, refresh ACLs after package manager exits.
if [ -x /etc/init.d/rpcd ]; then
 (sleep 3; /etc/init.d/rpcd restart) </dev/null >/dev/null 2>&1 &
fi
exit 0
EOF
chmod 755 "$stage/refresh"
export STAGING_DIR_HOST="$(realpath "$1")/staging_dir/host"
bin="$STAGING_DIR_HOST/bin"
export SOURCE_DATE_EPOCH=1797984000
case "$2" in
apk)
 d="$pkg/lib/apk/packages"
 mkdir -p "$d"
 (cd "$pkg"; find . -type f -printf '/%P\n' | sort) > "$stage/list"
 cp "$stage/list" "$d/$name.list"
 echo /etc/config/log-highlight > "$d/$name.conffiles"
 echo "/etc/config/log-highlight $(sha256sum "$pkg/etc/config/log-highlight" | cut -d' ' -f1)" > "$d/$name.conffiles_static"
 find "$pkg" -exec touch -d "@$SOURCE_DATE_EPOCH" {} +
 "$bin/fakeroot" -- "$bin/apk" mkpkg --info "name:$name" --info "version:$ver" --info 'arch:noarch' --info 'license:Apache-2.0' --info 'depends:luci-base luci-mod-status' --info 'description:LuCI system and kernel log highlighting and filters' --script "post-install:$stage/refresh" --script "post-upgrade:$stage/refresh" --script "post-deinstall:$stage/refresh" --files "$pkg" --output "$out/$name-$ver.apk"
 "$bin/apk" --allow-untrusted verify "$out/$name-$ver.apk"
 ;;
ipk)
 export TAR_OPTIONS="--owner=0 --group=0"
 mkdir -p "$pkg/CONTROL"
 echo /etc/config/log-highlight > "$pkg/CONTROL/conffiles"
 cp "$stage/refresh" "$pkg/CONTROL/postinst"
 cp "$stage/refresh" "$pkg/CONTROL/postrm"
 cat > "$pkg/CONTROL/control" <<EOF
Package: $name
Version: $ver
Architecture: all
Depends: luci-base, luci-mod-status
Section: luci
Priority: optional
Installed-Size: 0
Maintainer: Log Highlight contributors
License: Apache-2.0
Description: LuCI system and kernel log highlighting and filters
EOF
 "$bin/fakeroot" -- "$(realpath "$1")/scripts/ipkg-build" "$pkg" "$out"
 ;;
*) exit 2;;
esac
