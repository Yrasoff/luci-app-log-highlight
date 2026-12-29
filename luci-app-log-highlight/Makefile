include $(TOPDIR)/rules.mk

LUCI_TITLE:=Log Highlight for LuCI
LUCI_DEPENDS:=+luci-mod-status
LUCI_PKGARCH:=all
PKG_VERSION:=1.1.0_beta2
PKG_RELEASE:=1
PKG_LICENSE:=Apache-2.0

define Package/luci-app-log-highlight/conffiles
/etc/config/log-highlight
endef

include ../../luci.mk
