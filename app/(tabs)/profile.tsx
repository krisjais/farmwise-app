import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { Bell, Calculator, CalendarCheck, FlaskConical, LogOut, ShieldCheck } from "lucide-react-native";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import type { LocaleCode } from "@/types/api";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, locale, setLocale, clearSession } = useAppStore();
  const [notifStatus, setNotifStatus] = useState<string>("Not checked");
  const t = TRANSLATIONS[locale].auth;

  const changeLang = async (code: LocaleCode) => {
    await setLocale(code);
    if (user) {
      await farmwiseApi.updatePreferences(code).catch(() => {});
    }
  };

  const requestNotifs = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    setNotifStatus(status === "granted" ? "Enabled (local reminders)" : "Declined");
  };

  const handleLogout = async () => {
    await farmwiseApi.logout().catch(() => {});
    await clearSession();
    router.replace("/auth");
  };

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.profileCard}>
          <Text style={styles.name}>{user?.name ?? "Guest"}</Text>
          <Text style={styles.role}>
            {user?.isDemo ? "Demonstration Account" : "Registered Farmer Account"} · {user?.roles.join(", ")}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Language / भाषा</Text>
          <View style={styles.langRow}>
            {(
              [
                { code: "en-IN", label: "English" },
                { code: "hi-IN", label: "हिन्दी" },
                { code: "mr-IN", label: "मराठी" },
              ] as Array<{ code: LocaleCode; label: string }>
            ).map((l) => (
              <Pressable
                key={l.code}
                onPress={() => changeLang(l.code)}
                style={[styles.langBtn, locale === l.code && styles.langBtnActive]}
              >
                <Text style={[styles.langText, locale === l.code && styles.langTextActive]}>{l.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Farm Tools & Records</Text>
          <Pressable onPress={() => router.push("/soil")} style={styles.rowBtn}>
            <FlaskConical size={18} color="#062756" />
            <Text style={styles.rowText}>Soil Health Intelligence & Saved Reports</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/scanner")} style={styles.rowBtn}>
            <FlaskConical size={18} color="#007A6E" />
            <Text style={styles.rowText}>Scan Soil Health Card</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/budget")} style={styles.rowBtn}>
            <Calculator size={18} color="#062756" />
            <Text style={styles.rowText}>Season Budget & Break-Even Planner</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/activity")} style={styles.rowBtn}>
            <CalendarCheck size={18} color="#57B809" />
            <Text style={styles.rowText}>Farm Activity Timeline</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Pressable onPress={requestNotifs} style={styles.rowBtn}>
            <Bell size={18} color="#062756" />
            <Text style={styles.rowText}>Notifications: {notifStatus}</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              Alert.alert(
                "Privacy & Security",
                "Authentication tokens are stored in encrypted SecureStore. Precise field coordinates are optional and cached data is cleared on sign out."
              )
            }
            style={styles.rowBtn}
          >
            <ShieldCheck size={18} color="#007A6E" />
            <Text style={styles.rowText}>Data Privacy & Security Policy</Text>
          </Pressable>
        </View>

        <Pressable onPress={handleLogout} style={styles.logoutBtn}>
          <LogOut size={18} color="#DC2626" />
          <Text style={styles.logoutText}>{t.logout}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  profileCard: { backgroundColor: "#062756", borderRadius: 18, padding: 20, gap: 4 },
  name: { fontSize: 22, fontWeight: "700", color: "#FFFFFF" },
  role: { fontSize: 13, color: "#CBE6DC" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    padding: 16,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#062756" },
  langRow: { flexDirection: "row", gap: 8 },
  langBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: "#F4F8F6",
    borderWidth: 1,
    borderColor: "#DCE7E1",
    alignItems: "center",
  },
  langBtnActive: { backgroundColor: "#ECFAD9", borderColor: "#57B809" },
  langText: { fontSize: 13, fontWeight: "600", color: "#334E68" },
  langTextActive: { color: "#062756", fontWeight: "700" },
  rowBtn: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  rowText: { fontSize: 14, fontWeight: "600", color: "#062756" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
    paddingVertical: 14,
  },
  logoutText: { color: "#DC2626", fontSize: 15, fontWeight: "700" },
});
