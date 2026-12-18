import React from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { GuidanceTarget } from "@/components/AgentGuidanceContext";

const CROP_IMAGES: Record<string, any> = {
  soybean: require("../assets/images/crop-soybean.jpg"),
  rice: require("../assets/images/crop-paddy.jpg"),
  onion: require("../assets/images/crop-onion.jpg"),
};

export default function CropsScreen() {
  const reduced = useReducedMotion();
  const { activeFieldId } = useAppStore();

  const dashQuery = useQuery({
    queryKey: ["dashboard", activeFieldId],
    enabled: Boolean(activeFieldId),
    queryFn: ({ signal }) => farmwiseApi.getFieldDashboard(activeFieldId!, false, signal),
  });

  const crops = dashQuery.data?.crops.items ?? [];

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <MobileSectionBanner
        eyebrow="Step 2 · Crop evidence comparison"
        title="Compare crops for your field"
        subtitle="Limiting field conditions appear first. Market prices never override water or drainage constraints."
        variant="compare"
      />

      {dashQuery.isLoading && <ActivityIndicator color="#007A6E" />}

      <GuidanceTarget id="crop_comparison_cards">
      {crops.map((c, idx) => (
        <Animated.View
          key={c.cropId}
          entering={reduced ? undefined : FadeInDown.duration(280).delay(idx * 55)}
          style={styles.card}
        >
          <Image
            source={CROP_IMAGES[c.cropId] ?? CROP_IMAGES.soybean}
            style={styles.photo}
            resizeMode="cover"
          />
          <View style={styles.body}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>{c.cropName.en}</Text>
              <View style={styles.badgePill}>
                <Text style={styles.badge}>{c.suitabilityLabel}</Text>
              </View>
            </View>
            <Text style={styles.meta}>
              Variety: {c.recommendedVariety ?? "Regional standard"} · Water: {c.waterRequirement ?? "—"} · Confidence: {c.confidence}
            </Text>
            <Text style={styles.reason}>Supporting / Reason: {c.primaryReason}</Text>
            {c.limitingFactor && <Text style={styles.limit}>Limiting: {c.limitingFactor}</Text>}
            {c.missingInputs.length > 0 && (
              <Text style={styles.missing}>Missing evidence: {c.missingInputs.join(", ")}</Text>
            )}
            <Text style={styles.source}>Source: {c.sourceAttribution ?? "District Approved Crop Rules"}</Text>
          </View>
        </Animated.View>
      ))}
      </GuidanceTarget>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "#DCE7E1" },
  photo: { width: "100%", height: 155 },
  body: { padding: 14, gap: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  title: { fontSize: 18, fontWeight: "700", color: "#062756", flex: 1 },
  badgePill: { backgroundColor: "#ECFAD9", borderWidth: 1, borderColor: "#C7EE94", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badge: { fontSize: 11, fontWeight: "700", color: "#3E8805" },
  meta: { fontSize: 12, color: "#007A6E", fontWeight: "600" },
  reason: { fontSize: 13, color: "#062756", lineHeight: 19 },
  limit: { fontSize: 12, color: "#B45309", fontWeight: "600" },
  missing: { fontSize: 12, color: "#5C728A" },
  source: { fontSize: 11, color: "#5C728A", marginTop: 4 },
});
