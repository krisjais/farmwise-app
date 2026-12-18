import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Bell, ChevronDown, Menu, Search } from "lucide-react-native";
import { useAppStore } from "@/stores/useAppStore";
import { SidebarDrawer } from "@/components/SidebarDrawer";
import { useQuery } from "@tanstack/react-query";
import { farmwiseApi } from "@/services/api";
import { rentalText } from "@/i18n/rentalText";

export function MobileAppHeader({ rentalCount = 3 }: { rentalCount?: number }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useAppStore((s) => s.user);
  const tr = rentalText(useAppStore((s) => s.locale));
  const delivery = useQuery({ queryKey: ["delivery-updates", user?.id], enabled: Boolean(user), refetchInterval: 15_000,
    queryFn: ({ signal }) => farmwiseApi.getDeliveryUpdates(signal) });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchText, setSearchText] = useState("");

  const initials = (user?.name ?? "MJ")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <SidebarDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} rentalCount={rentalCount} />
      <View style={[styles.topHeader, { paddingTop: Math.max(insets.top + 8, 12) }]}>
        <Pressable
          onPress={() => setDrawerOpen(true)}
          accessibilityLabel="Open sidebar menu"
          style={styles.iconBoxBtn}
        >
          <Menu size={19} color="#062756" />
        </Pressable>

        <View style={styles.searchPill}>
          <Search size={14} color="#5C728A" />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={() => {
              const q = searchText.toLowerCase();
              if (q.includes("sell") || q.includes("bech")) {
                router.push({ pathname: "/(tabs)/equipment", params: { market: "sell" } });
              } else if (q.includes("buy") || q.includes("kharid") || q.includes("sale")) {
                router.push({ pathname: "/(tabs)/equipment", params: { market: "buy" } });
              } else if (q.includes("rent") || q.includes("tractor") || q.includes("pump")) {
                router.push("/(tabs)/equipment");
              } else if (searchText.trim()) {
                router.push("/(tabs)/moti");
              }
            }}
            placeholder="Search anything..."
            placeholderTextColor="#5C728A"
            style={styles.searchInput}
          />
        </View>

        <Pressable accessibilityRole="button" accessibilityLabel={tr("timeline")} onPress={() => router.push("/activity")} style={styles.iconBoxBtn}>
          <Bell size={18} color="#062756" />
          {Boolean(delivery.data?.updates.length) && <View style={styles.bellDot} />}
        </Pressable>

        <Pressable onPress={() => router.push("/(tabs)/profile")} style={styles.avatarPill}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <ChevronDown size={14} color="#5C728A" />
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#DCE7E1",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBoxBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  bellDot: {
    position: "absolute",
    top: 7,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#57B809",
  },
  searchPill: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    backgroundColor: "#F8FBFD",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 6,
  },
  searchInput: { flex: 1, fontSize: 13, color: "#062756", paddingVertical: 0 },
  avatarPill: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    gap: 4,
  },
  avatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: "#062756",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
});
