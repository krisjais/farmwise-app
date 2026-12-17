import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react-native";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { rentalText } from "@/i18n/rentalText";

export default function ActivityScreen() {
  const router = useRouter();
  const { activeFieldId, user, locale } = useAppStore();
  const tr = rentalText(locale);
  const delivery = useQuery({ queryKey: ["delivery-updates", user?.id], enabled: Boolean(user),
    queryFn: ({ signal }) => farmwiseApi.getDeliveryUpdates(signal) });

  const dashQuery = useQuery({
    queryKey: ["dashboard", activeFieldId],
    enabled: Boolean(activeFieldId),
    queryFn: ({ signal }) => farmwiseApi.getFieldDashboard(activeFieldId!, false, signal),
  });

  const snap = dashQuery.data;

  const tasks = snap
    ? [
        {
          title: snap.soil.needsSoilTest ? "Complete soil assessment (Upload Soil Card)" : "Soil Health Card verified",
          detail: snap.soil.needsSoilTest
            ? "Current view uses 250 m SoilGrids baseline only."
            : "Confirmed lab pH is linked to this field.",
          route: "/scanner",
        },
        {
          title: "Confirm crop selection & water supply",
          detail: `Current season: ${snap.field.season} · Water: ${snap.field.waterReliability}`,
          route: "/crops",
        },
        {
          title: snap.earnings.plan ? "Review season budget & break-even" : "Prepare season budget",
          detail: snap.earnings.plan
            ? `Saved plan: ${snap.earnings.plan.name}`
            : "No saved budget plan for this field yet.",
          route: "/budget",
        },
        {
          title: "Review 7-day weather forecast",
          detail: snap.weather.data?.peakRainWindow.summaryText ?? "Check Open-Meteo rainfall window.",
          route: "/weather",
        },
        {
          title: "Arrange nearby equipment",
          detail: `${snap.equipment.items.length} nearby listings available.`,
          route: "/(tabs)/equipment",
        },
      ]
    : [];

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <MobileSectionBanner
        eyebrow="Field Action Plan"
        title="Farm Activity Timeline"
        subtitle="Generated directly from your active farm's verified status and rules."
        variant="farm"
      />

      {Boolean(delivery.data?.updates.length) && <Text accessibilityRole="header" style={styles.title}>{tr("timeline")}</Text>}
      {delivery.data?.updates.map((update, index) => <Pressable accessibilityRole="link" key={`${update.bookingId}-${update.at}-${index}`} style={styles.card}
        onPress={() => update.canOpenTracking ? router.push({ pathname: "/tracking/[id]", params: { id: update.bookingId, leg: update.leg } })
          : router.push({ pathname: "/(tabs)/equipment", params: { view: "bookings" } })}>
        <View style={styles.left}>
          <Text style={styles.title}>{update.equipment} · {tr(update.leg)}</Text>
          <Text style={styles.detail}>{tr(update.status)} · {new Date(update.at).toLocaleString(locale)}</Text>
        </View>
        <ArrowRight size={18} color="#007A6E" />
      </Pressable>)}

      {tasks.map((t, idx) => (
        <Pressable key={idx} onPress={() => router.push(t.route as any)} style={styles.card}>
          <View style={styles.left}>
            <Text style={styles.title}>{t.title}</Text>
            <Text style={styles.detail}>{t.detail}</Text>
          </View>
          <ArrowRight size={18} color="#007A6E" />
        </Pressable>
      ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  left: { flex: 1, gap: 4 },
  title: { fontSize: 15, fontWeight: "700", color: "#062756" },
  detail: { fontSize: 12, color: "#5C728A" },
});
