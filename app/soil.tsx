import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Camera, MapPin } from "lucide-react-native";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { ProvenanceTag } from "@/components/ProvenanceTag";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { GuidanceTarget } from "@/components/AgentGuidanceContext";

const HOTSPOTS = [
  { id: "ph", label: "pH", x: "24%", y: "32%" },
  { id: "n", label: "N", x: "50%", y: "28%" },
  { id: "p", label: "P", x: "72%", y: "44%" },
  { id: "k", label: "K", x: "38%", y: "62%" },
  { id: "oc", label: "OC", x: "22%", y: "54%" },
];

export default function SoilScreen() {
  const router = useRouter();
  const { locale, activeFieldId } = useAppStore();
  const t = TRANSLATIONS[locale].soil;
  const [spotId, setSpotId] = useState("ph");

  const dashQuery = useQuery({
    queryKey: ["dashboard", activeFieldId],
    enabled: Boolean(activeFieldId),
    queryFn: ({ signal }) => farmwiseApi.getFieldDashboard(activeFieldId!, false, signal),
  });

  const reportsQuery = useQuery({
    queryKey: ["reports", activeFieldId],
    enabled: Boolean(activeFieldId),
    queryFn: ({ signal }) => farmwiseApi.getReports(activeFieldId!, signal).then((r) => r.reports),
  });

  const snap = dashQuery.data;
  const latestReport = reportsQuery.data?.[0];

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <MobileSectionBanner
        eyebrow="Soil Health Evidence"
        title={t.title}
        subtitle="250 m SoilGrids baseline estimates are kept strictly separate from field Soil Health Card lab tests."
        variant="soil"
      />

      <View style={styles.crossCard}>
        <Image source={require("../assets/images/chapter2-soil.jpg")} style={styles.crossImg} resizeMode="cover" />
        {HOTSPOTS.map((h) => (
          <Pressable
            key={h.id}
            onPress={() => setSpotId(h.id)}
            style={[
              styles.hotspot,
              { left: h.x as any, top: h.y as any },
              spotId === h.id && styles.hotspotActive,
            ]}
          >
            <Text style={[styles.hotspotText, spotId === h.id && { color: "#062756" }]}>{h.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>{t.regionalEstimate}</Text>
          <ProvenanceTag kind="estimate" />
        </View>
        <Text style={styles.metric}>
          {snap?.soil.mapEstimate?.value != null
            ? `Soil pH: ${snap.soil.mapEstimate.value} (${snap.soil.mapEstimate.additionalProperties?.textureClass ?? "250 m grid"})`
            : "No SoilGrids raster coverage for this coordinate"}
        </Text>
        <Text style={styles.note}>
          250 m map estimates cover multiple plots and cannot replace field laboratory measurements for N, P, K, or micronutrients.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>{t.labReport}</Text>
          <ProvenanceTag kind={latestReport?.status === "confirmed" ? "lab" : "unavailable"} />
        </View>

        {latestReport ? (
          <>
            <Text style={styles.note}>
              Lab: {latestReport.labName ?? "Uploaded Report"} · Date: {latestReport.testDate ?? "Undated"}
            </Text>
            {latestReport.readings.map((r) => (
              <View key={r.key} style={styles.paramRow}>
                <Text style={styles.paramLabel}>{r.label}</Text>
                <Text style={styles.paramVal}>
                  {r.value !== null ? `${r.value} ${r.unit}` : "Missing / Not tested"}
                </Text>
              </View>
            ))}
            <Pressable
              onPress={() => router.push({ pathname: "/(tabs)/moti", params: { reportId: latestReport.id } })}
              style={styles.motiBtn}
            >
              <Text style={styles.motiBtnText}>{t.understandWithMoti}</Text>
            </Pressable>
          </>
        ) : (
          <Text style={styles.note}>No Soil Health Card uploaded for this field yet.</Text>
        )}

        <GuidanceTarget id="soil_report_upload">
          <Pressable onPress={() => router.push("/scanner")} style={styles.scanBtn}>
            <Camera size={18} color="#FFFFFF" />
            <Text style={styles.scanBtnText}>{t.scanCard}</Text>
          </Pressable>
        </GuidanceTarget>

        <GuidanceTarget id="find_soil_centres_btn">
          <Pressable onPress={() => router.push("/soil-centres")} style={styles.centreBtn}>
            <MapPin size={18} color="#062756" />
            <Text style={styles.centreBtnText}>Find Soil Testing Centre</Text>
          </Pressable>
        </GuidanceTarget>
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  crossCard: { borderRadius: 16, overflow: "hidden", position: "relative", height: 205, borderWidth: 1, borderColor: "#DCE7E1" },
  crossImg: { width: "100%", height: "100%" },
  hotspot: {
    position: "absolute",
    backgroundColor: "#062756",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  hotspotActive: { backgroundColor: "#ECFAD9", borderColor: "#57B809" },
  hotspotText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: "#DCE7E1" },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#062756", flex: 1 },
  metric: { fontSize: 16, fontWeight: "700", color: "#007A6E" },
  note: { fontSize: 12, color: "#5C728A", lineHeight: 18 },
  paramRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F4F8F6" },
  paramLabel: { fontSize: 13, fontWeight: "600", color: "#062756" },
  paramVal: { fontSize: 13, fontWeight: "700", color: "#007A6E" },
  scanBtn: { backgroundColor: "#007A6E", borderRadius: 10, paddingVertical: 13, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  scanBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  motiBtn: { backgroundColor: "#ECFAD9", borderWidth: 1, borderColor: "#C7EE94", borderRadius: 10, paddingVertical: 13, alignItems: "center" },
  motiBtnText: { color: "#3E8805", fontSize: 14, fontWeight: "700" },
  centreBtn: { backgroundColor: "#F4F8F6", borderWidth: 1, borderColor: "#C5D8CD", borderRadius: 10, paddingVertical: 12, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  centreBtnText: { color: "#062756", fontSize: 14, fontWeight: "700" },
});
