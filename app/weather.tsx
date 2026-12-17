import React from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { ProvenanceTag } from "@/components/ProvenanceTag";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { MobileAppHeader } from "@/components/MobileAppHeader";

export default function WeatherScreen() {
  const { activeFieldId } = useAppStore();

  const dashQuery = useQuery({
    queryKey: ["dashboard", activeFieldId],
    enabled: Boolean(activeFieldId),
    queryFn: ({ signal }) => farmwiseApi.getFieldDashboard(activeFieldId!, false, signal),
  });

  const w = dashQuery.data?.weather.data;

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <MobileSectionBanner
        eyebrow="Open-Meteo Local Forecast"
        title="Weather & Rain Outlook"
        subtitle="Using your active farm's saved coordinates. Official district alerts are displayed only when connected."
        variant="farm"
      >
        <View style={{ marginTop: 4 }}>
          <ProvenanceTag kind={w?.freshness === "live" ? "live" : w?.freshness === "cached" ? "cached" : "unavailable"} />
        </View>
      </MobileSectionBanner>

      {dashQuery.isLoading && <ActivityIndicator color="#007A6E" />}

      {w ? (
        <>
          <View style={styles.card}>
            <Text style={styles.temp}>
              {w.current.tempC != null ? `${w.current.tempC}°C` : "—"} · {w.current.conditionLabel}
            </Text>
            <Text style={styles.meta}>
              Humidity: {w.current.humidityPct ?? "—"}% · Wind: {w.current.windSpeedKmh ?? "—"} km/h
            </Text>
            <Text style={styles.meta}>{w.peakRainWindow.summaryText}</Text>
            <Text style={styles.note}>Retrieved: {w.retrievedAt.slice(0, 16).replace("T", " ")}</Text>
            <Text style={styles.warning}>{w.warning.note}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Next Hours</Text>
            {w.hourly.slice(0, 6).map((h, i) => (
              <View key={i} style={styles.row}>
                <Text style={styles.rowLabel}>{h.intervalLabel}</Text>
                <Text style={styles.rowVal}>
                  {h.tempC ?? "—"}°C · {h.rainProbabilityPct ?? 0}% rain
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>7-Day Forecast</Text>
            {w.rows.map((d) => (
              <View key={d.date} style={styles.row}>
                <Text style={styles.rowLabel}>{d.date}</Text>
                <Text style={styles.rowVal}>
                  {d.tempMinC ?? "—"}°–{d.tempMaxC ?? "—"}°C · {d.precipitationMm ?? 0} mm
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.meta}>Live weather is currently unavailable. Please try again later.</Text>
        </View>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 8, borderWidth: 1, borderColor: "#DCE7E1" },
  temp: { fontSize: 24, fontWeight: "800", color: "#062756" },
  meta: { fontSize: 13, color: "#334E68" },
  note: { fontSize: 11, color: "#5C728A" },
  warning: { fontSize: 12, color: "#007A6E", backgroundColor: "#E0F2EF", padding: 9, borderRadius: 10 },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#062756" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F4F8F6" },
  rowLabel: { fontSize: 13, color: "#062756" },
  rowVal: { fontSize: 13, fontWeight: "700", color: "#007A6E" },
});
