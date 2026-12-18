import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Calculator,
  CalendarCheck,
  Globe,
  LayoutGrid,
  LogOut,
  Scale,
  ShoppingBag,
  Sprout,
  Tractor,
  X,
} from "lucide-react-native";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import type { LocaleCode } from "@/types/api";

interface SidebarDrawerProps {
  visible: boolean;
  onClose: () => void;
  rentalCount?: number;
}

const DRAWER_WIDTH = 268;
const USE_NATIVE_DRIVER = Platform.OS !== "web";

const NAV_ITEMS = [
  { label: "Dashboard", route: "/(tabs)", icon: LayoutGrid },
  { label: "My farm", route: "/(tabs)/farm", icon: Sprout },
  { label: "Compare", route: "/crops", icon: Scale },
  { label: "Budget", route: "/budget", icon: Calculator },
  { label: "Rentals", route: "/(tabs)/equipment", icon: Tractor, hasBadge: true },
  { label: "Buy & Sell", route: "/(tabs)/equipment?market=sell", icon: ShoppingBag },
  { label: "Activity", route: "/activity", icon: CalendarCheck },
] as const;

export function SidebarDrawer({ visible, onClose, rentalCount = 3 }: SidebarDrawerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLocalSearchParams<{ market?: string }>();
  const insets = useSafeAreaInsets();
  const { locale, setLocale, clearSession } = useAppStore();

  const [rendered, setRendered] = useState(visible);
  const slideX = useRef(new Animated.Value(visible ? 0 : -DRAWER_WIDTH)).current;
  const backdropOpacity = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    if (visible && !rendered) {
      slideX.setValue(-DRAWER_WIDTH);
      backdropOpacity.setValue(0);
      setRendered(true);
      return;
    }

    slideX.stopAnimation();
    backdropOpacity.stopAnimation();

    if (visible && rendered) {
      Animated.parallel([
        Animated.timing(slideX, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start();
    } else if (!visible && rendered) {
      Animated.parallel([
        Animated.timing(slideX, {
          toValue: -DRAWER_WIDTH,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          easing: Easing.in(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]).start(({ finished }) => {
        if (finished) {
          setRendered(false);
        }
      });
    }
  }, [visible, rendered, slideX, backdropOpacity]);

  const navigateTo = (route: string) => {
    onClose();
    router.push(route as any);
  };

  const handleLogout = async () => {
    onClose();
    await farmwiseApi.logout().catch(() => {});
    await clearSession();
    router.replace("/auth");
  };

  const cycleLocale = async () => {
    const order: LocaleCode[] = ["en-IN", "hi-IN", "mr-IN"];
    const next = order[(order.indexOf(locale) + 1) % order.length];
    await setLocale(next);
    await farmwiseApi.updatePreferences(next).catch(() => {});
  };

  const langLabel = locale === "hi-IN" ? "हिन्दी" : locale === "mr-IN" ? "मराठी" : "English";

  if (!rendered) {
    return null;
  }

  return (
    <Modal visible={rendered} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu backdrop" />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawer,
            {
              transform: [{ translateX: slideX }],
              paddingTop: Math.max(insets.top + 6, 12),
              paddingBottom: Math.max(insets.bottom + 8, 12),
            },
          ]}
        >
          <View style={styles.drawerInner}>
            <View>
              <View style={styles.drawerHeader}>
                <View style={styles.brandRow}>
                  <Image
                    source={require("../assets/images/farmwise-logo.png")}
                    style={styles.logo}
                    resizeMode="contain"
                  />
                  <Text style={styles.brandTitle}>FarmWise</Text>
                </View>
                <Pressable onPress={onClose} accessibilityLabel="Close sidebar menu" style={styles.closeBtn}>
                  <X size={20} color="#5C728A" />
                </Pressable>
              </View>

              <View style={styles.list}>
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const normPath = pathname === "/index" ? "/" : pathname;
                  const baseRoute = item.route.split("?")[0].replace("/(tabs)", "") || "/";
                  const isSellItem = item.route.includes("market=sell");
                  const inBuySell = params.market === "sell" || params.market === "buy";
                  const isActive = isSellItem
                    ? normPath === "/equipment" && inBuySell
                    : (normPath === baseRoute && (baseRoute !== "/equipment" || !inBuySell)) ||
                      (baseRoute === "/farm" && (normPath === "/soil" || normPath === "/scanner"));
                  return (
                    <Pressable
                      key={item.route}
                      onPress={() => navigateTo(item.route)}
                      style={[styles.navItem, isActive && styles.navItemActive]}
                    >
                      {isActive && <View style={styles.activeLeftBar} />}
                      <Icon size={18} color={isActive ? "#3E8805" : "#5C728A"} />
                      <Text style={[styles.navText, isActive && styles.navTextActive]}>
                        {item.label}
                      </Text>
                      {"hasBadge" in item && item.hasBadge && (
                        <View style={styles.countPill}>
                          <Text style={styles.countText}>{rentalCount}</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.footer}>
              <Pressable onPress={cycleLocale} style={styles.footerRow}>
                <Globe size={17} color="#5C728A" />
                <Text style={styles.footerText}>{langLabel}</Text>
              </Pressable>
              <Pressable onPress={handleLogout} style={styles.footerRow}>
                <LogOut size={17} color="#007A6E" />
                <Text style={[styles.footerText, { color: "#062756", fontWeight: "700" }]}>
                  Login / Switch user
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(6, 39, 86, 0.42)",
  },
  drawer: {
    width: DRAWER_WIDTH,
    maxWidth: "80%",
    backgroundColor: "#FFFFFF",
    height: "100%",
    borderRightWidth: 1,
    borderRightColor: "rgba(6, 39, 86, 0.08)",
    shadowColor: "#062756",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 6, height: 0 },
    elevation: 12,
  },
  drawerInner: {
    flex: 1,
    justifyContent: "space-between",
  },
  drawerHeader: {
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 28, height: 28, borderRadius: 6 },
  brandTitle: { fontSize: 18, fontWeight: "800", color: "#062756" },
  closeBtn: { padding: 6 },
  list: { paddingHorizontal: 14, paddingTop: 10, gap: 4 },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    position: "relative",
  },
  navItemActive: {
    backgroundColor: "#ECFAD9",
    borderWidth: 1,
    borderColor: "#C7EE94",
  },
  activeLeftBar: {
    position: "absolute",
    left: 0,
    top: 8,
    bottom: 8,
    width: 3.5,
    borderRadius: 4,
    backgroundColor: "#57B809",
  },
  navText: { fontSize: 15, fontWeight: "500", color: "#334E68", flex: 1 },
  navTextActive: { color: "#062756", fontWeight: "700" },
  countPill: {
    backgroundColor: "#007A6E",
    borderRadius: 999,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  countText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#E2ECE7",
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
  },
  footerRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  footerText: { fontSize: 14, fontWeight: "600", color: "#334E68" },
});
