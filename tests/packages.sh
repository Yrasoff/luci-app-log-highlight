#!/bin/bash
set -eu
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
apk="$(realpath "$1")/staging_dir/host/bin/apk"
opkg="$(realpath "$2")/staging_dir/host/bin/opkg"
mkdir -p "$d/apk" "$d/ipk/usr/lib/opkg" "$d/ipk/tmp"
mkdir -p "$d/ipk/usr/lib/opkg/info"
echo 'arch all 1' > "$d/opkg.conf"
for pkg in luci-base luci-mod-status; do
 touch "$d/ipk/usr/lib/opkg/info/$pkg.list"
 "$apk" mkpkg --info "name:$pkg" --info 'version:1.0-r1' --info 'arch:noarch' --output "$d/$pkg.apk"
 printf 'Package: %s\nVersion: 1.0-r1\nArchitecture: all\nStatus: install ok installed\n\n' "$pkg" >> "$d/ipk/usr/lib/opkg/status"
done
"$apk" --allow-untrusted --root "$d/apk" --initdb --no-network --no-scripts --usermode --force-non-repository add "$d"/*.apk "$PWD"/dist/*.apk
"$opkg" -f "$d/opkg.conf" -o "$d/ipk" install "$PWD"/dist/*.ipk
for kind in apk ipk; do
 diff -r luci-app-log-highlight/htdocs "$d/$kind/www"
 test -x "$d/$kind/usr/libexec/rpcd/log-highlight"
 diff -r luci-app-log-highlight/root/usr/libexec "$d/$kind/usr/libexec"
 diff -r luci-app-log-highlight/root/usr/share "$d/$kind/usr/share"
 cmp luci-app-log-highlight/root/etc/config/log-highlight "$d/$kind/etc/config/log-highlight"
done
