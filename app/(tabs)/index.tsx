import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Calculator,
  CloudRain,
  FlaskConical,
  MapPin,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  Sprout,
  Square,
  Tractor,
  Volume2,
  X,
} from "lucide-react-native";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { ActiveFarmHeader } from "@/components/ActiveFarmHeader";
import { ProvenanceTag } from "@/components/ProvenanceTag";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { DashboardKpiSparkCard } from "@/components/DashboardKpiSparkCard";
import { HeroFarmlandIllustration } from "@/components/HeroFarmlandIllustration";
import { MotiMascot } from "@/components/MotiMascot";
import { formatINR } from "@/utils/format";

export default function HomeScreen() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { user, locale, activeFieldId, setActiveFieldId, cachedSnapshot, saveCachedSnapshot, loadCachedSnapshot } =
    useAppStore();
  const t = TRANSLATIONS[locale].home;
  const [speaking, setSpeaking] = useState(false);
  const [showBubble, setShowBubble] = useState(true);

  const fieldsQuery = useQuery({
    queryKey: ["fields", user?.id],
    enabled: Boolean(user),
    queryFn: ({ signal }) => farmwiseApi.getFields(signal).then((r) => r.fields),
  });

  const fields = fieldsQuery.data ?? [];
  const resolvedFieldId =
    activeFieldId && fields.some((f) => f.id === activeFieldId) ? activeFieldId : fields[0]?.id ?? null;

  useEffect(() => {
    if (resolvedFieldId && resolvedFieldId !== activeFieldId) {
      setActiveFieldId(resolvedFieldId);
    }
  }, [resolvedFieldId, activeFieldId, setActiveFieldId]);

  useEffect(() => {
    if (resolvedFieldId) loadCachedSnapshot(resolvedFieldId);
  }, [resolvedFieldId, loadCachedSnapshot]);

  const dashQuery = useQuery({
    queryKey: ["dashboard", user?.id, resolvedFieldId],
    enabled: Boolean(user && resolvedFieldId),
    queryFn: async ({ signal }) => {
      const snap = await farmwiseApi.getFieldDashboard(resolvedFieldId!, false, signal);
      await saveCachedSnapshot(resolvedFieldId!, snap);
      return snap;
    },
  });

  const snap = dashQuery.data ?? (cachedSnapshot?.fieldId === resolvedFieldId ? cachedSnapshot.data : null);
  const isCachedOffline = !dashQuery.data && Boolean(snap);

  const initials = (user?.name ?? "MJ")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const toggleSpeakSummary = () => {
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
      return;
    }
    if (!snap) return;
    const wTemp = snap.weather.data?.current.tempC;
    const soilPh = snap.soil.confirmedReading?.value ?? snap.soil.mapEstimate?.value;
    const text = `${snap.field.name} in ${snap.field.villageName}. ${
      wTemp != null ? `Temperature ${wTemp} degrees Celsius.` : ""
    } ${snap.weather.data?.peakRainWindow.summaryText ?? ""} ${
      soilPh != null ? `Soil pH ${soilPh}.` : ""
    } Next recommended step: ${snap.prioritisedNextStep.title}.`;
    setSpeaking(true);
    Speech.speak(text, {
      language: locale,
      onDone: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  };

  const enterAnim = (delayMs: number) =>
    reducedMotion ? undefined : FadeInDown.duration(320).delay(delayMs);

  const weatherSeries =
    snap?.weather.data?.hourly?.slice(0, 6).map((h) => h.tempC ?? 26) ?? [24, 26, 28, 29, 27, 25];

  return (
    <View style={styles.container}>
      <MobileAppHeader rentalCount={snap?.equipment.items.length ?? 3} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={dashQuery.isRefetching}
            onRefresh={() => {
              fieldsQuery.refetch();
              dashQuery.refetch();
            }}
            tintColor="#007A6E"
          />
        }
      >
        {/* Website-Exact Hero Greeting Banner Card with Floating Isometric Farmland Illustration */}
        <Animated.View entering={enterAnim(0)} style={styles.heroCard}>
          <View style={styles.heroTopStripe} />

          <View style={styles.heroInner}>
            <View style={styles.demoStatusPill}>
              <View style={styles.greenDot} />
              <Text style={styles.demoStatusText}>
                {user?.name ?? "Farmer"} {user?.isDemo ? "· Demo data" : "· Active farm"}
              </Text>
            </View>

            <Text style={styles.heroFieldTitle}>
              {snap ? `${snap.field.name} · ${snap.field.villageName}` : `Namaste, ${user?.name ?? "Farmer"}`}
            </Text>

            {snap ? (
              <Text style={styles.heroFieldMeta}>
                {snap.field.talukaName} · {snap.field.districtName} · {snap.field.areaAcres} acres (
                {snap.field.areaHectares} ha) · {snap.field.season}
              </Text>
            ) : (
              <Text style={styles.heroFieldMeta}>{t.whatNext}</Text>
            )}

            {/* Action Pills Row */}
            <View style={styles.actionWrap}>
              <Pressable onPress={() => router.push("/(tabs)/farm")} style={styles.whiteBtn}>
                <MapPin size={14} color="#062756" />
                <Text style={styles.whiteBtnText}>Edit location</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  if (resolvedFieldId) dashQuery.refetch();
                }}
                style={styles.whiteBtn}
              >
                <RefreshCw size={14} color="#062756" />
                <Text style={styles.whiteBtnText}>Refresh</Text>
              </Pressable>

              <Pressable onPress={toggleSpeakSummary} style={styles.mintBtn}>
                {speaking ? <Square size={14} color="#DC2626" /> : <Volume2 size={14} color="#3E8805" />}
                <Text style={styles.mintBtnText}>{speaking ? "Stop audio" : "Listen to summary"}</Text>
              </Pressable>

              <Pressable onPress={() => router.push("/(tabs)/moti")} style={styles.navyBtn}>
                <MessageSquareText size={14} color="#86EFAC" />
                <Text style={styles.navyBtnText}>Ask FarmWise AI</Text>
              </Pressable>
            </View>

            {/* Floating Isometric 3D Farmland SVG Illustration */}
            <HeroFarmlandIllustration />

            <Text style={styles.heroQuote}>
              “Clear field evidence and honest rental prices turn seasonal uncertainty into confident decisions.”
            </Text>

            <View style={styles.accentBars}>
              <View style={[styles.barSeg, { width: 22, backgroundColor: "#062756" }]} />
              <View style={[styles.barSeg, { width: 14, backgroundColor: "#007A6E" }]} />
              <View style={[styles.barSeg, { width: 14, backgroundColor: "#57B809" }]} />
            </View>
          </View>
        </Animated.View>

        {fields.length > 1 && (
          <Animated.View entering={enterAnim(50)}>
            <ActiveFarmHeader fields={fields} onAddFarm={() => router.push("/(tabs)/farm")} />
          </Animated.View>
        )}

        {/* Connected 4-Step Farming Journey Grid (Strict 2x2 Layout) */}
        <Animated.View entering={enterAnim(90)} style={styles.journeyGrid}>
          {[
            [
              { step: "1", title: "Soil Report", route: "/soil" },
              { step: "2", title: "Crop Compare", route: "/crops" },
            ],
            [
              { step: "3", title: "Budget Plan", route: "/budget" },
              { step: "4", title: "Rentals", route: "/(tabs)/equipment" },
            ],
          ].map((row, rowIdx) => (
            <View key={rowIdx} style={styles.journeyRow}>
              {row.map((item) => (
                <Pressable
                  key={item.step}
                  onPress={() => router.push(item.route as any)}
                  style={styles.journeyCard}
                >
                  <View style={styles.journeyStepPill}>
                    <Text style={styles.journeyStepText}>{item.step}</Text>
                  </View>
                  <Text style={styles.journeyTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <ArrowRight size={14} color="#007A6E" />
                </Pressable>
              ))}
            </View>
          ))}
        </Animated.View>

        {isCachedOffline && (
          <View style={styles.offlineBanner}>
            <ProvenanceTag kind="cached" />
            <Text style={styles.offlineText}>
              {t.offlineNotice} ({cachedSnapshot?.cachedAt.slice(0, 16).replace("T", " ")})
            </Text>
          </View>
        )}

        {fieldsQuery.isLoading && <ActivityIndicator color="#007A6E" style={{ marginTop: 16 }} />}

        {!fieldsQuery.isLoading && fields.length === 0 && (
          <Pressable onPress={() => router.push("/(tabs)/farm")} style={styles.dashCard}>
            <Text style={styles.cardTitle}>No farms added yet</Text>
            <Text style={styles.cardBody}>{t.noFarmPrompt}</Text>
          </Pressable>
        )}

        {snap && (
          <>
            {/* 4 KPI Spark Cards (2x2 Grid — Website KpiSparkCard) */}
            <Animated.View entering={enterAnim(130)} style={styles.kpiRow}>
              <DashboardKpiSparkCard
                title="Weather"
                value={snap.weather.data?.current?.tempC != null ? `${snap.weather.data.current.tempC}°C` : "—"}
                caption={snap.weather.data?.current?.conditionLabel ?? "Unavailable"}
                tone="teal"
                series={weatherSeries}
              />
              <DashboardKpiSparkCard
                title="Soil pH"
                value={
                  snap.soil.confirmedReading?.value != null
                    ? `${snap.soil.confirmedReading.value} pH`
                    : snap.soil.mapEstimate?.value != null
                      ? `${snap.soil.mapEstimate.value} pH`
                      : "Unknown"
                }
                caption={snap.soil.confirmedReading ? "Lab verified" : "250 m map est."}
                tone="leaf"
                series={[6.6, 6.8, 7.0, 6.9, snap.soil.confirmedReading?.value ?? snap.soil.mapEstimate?.value ?? 7.0]}
              />
            </Animated.View>

            <Animated.View entering={enterAnim(170)} style={styles.kpiRow}>
              <DashboardKpiSparkCard
                title="Season Costs"
                value={snap.earnings.plan ? formatINR(snap.earnings.plan.totalCostPaise) : "Not set"}
                caption={
                  snap.earnings.plan?.breakEvenPerQuintalPaise
                    ? `Break-even ${formatINR(snap.earnings.plan.breakEvenPerQuintalPaise)}/q`
                    : "Create plan"
                }
                tone="navy"
                series={[22, 26, 28, 30, 30.2]}
              />
              <DashboardKpiSparkCard
                title="Equipment"
                value={
                  snap.equipment.items[0] ? `${formatINR(snap.equipment.items[0].totalPaise)}/d` : "None"
                }
                caption={
                  snap.equipment.items[0]?.savingPct
                    ? `Save ${snap.equipment.items[0].savingPct}% vs median`
                    : "Nearby rentals"
                }
                tone="emerald"
                series={[500, 480, 420, 360, 300]}
              />
            </Animated.View>

            {/* Next Recommended Action Card */}
            <Animated.View entering={enterAnim(210)}>
              <Pressable
                onPress={() => {
                  const id = snap.prioritisedNextStep.id;
                  if (id === "ADD_SOIL_TEST") router.push("/scanner");
                  else if (id === "COMPARE_CROPS" || id === "CONFIRM_WATER_SUPPLY") router.push("/crops");
                  else if (id === "UPDATE_BUDGET") router.push("/budget");
                  else router.push("/(tabs)/equipment");
                }}
                style={styles.priorityCard}
              >
                <Text style={styles.priorityEyebrow}>NEXT RECOMMENDED ACTION</Text>
                <Text style={styles.priorityTitle}>{snap.prioritisedNextStep.title}</Text>
                <Text style={styles.priorityReason}>{snap.prioritisedNextStep.reason}</Text>
                <View style={styles.priorityCta}>
                  <Text style={styles.priorityCtaText}>{snap.prioritisedNextStep.ctaLabel}</Text>
                  <ArrowRight size={15} color="#062756" />
                </View>
              </Pressable>
            </Animated.View>

            {/* Weather, Soil, Crop, Budget, Equipment Cards */}
            <Animated.View entering={enterAnim(240)}>
              <Pressable onPress={() => router.push("/weather")} style={styles.dashCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.iconTitle}>
                    <CloudRain size={18} color="#007A6E" />
                    <Text style={styles.cardTitle}>{t.weather}</Text>
                  </View>
                  <ProvenanceTag
                    kind={
                      snap.weather.data?.freshness === "live"
                        ? "live"
                        : snap.weather.data?.freshness === "cached"
                          ? "cached"
                          : "unavailable"
                    }
                  />
                </View>
                <Text style={styles.cardBody}>{snap.weather.data?.peakRainWindow?.summaryText}</Text>
              </Pressable>
            </Animated.View>

            <Animated.View entering={enterAnim(270)}>
              <Pressable onPress={() => router.push("/soil")} style={styles.dashCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.iconTitle}>
                    <FlaskConical size={18} color="#062756" />
                    <Text style={styles.cardTitle}>{t.soilStatus}</Text>
                  </View>
                  <ProvenanceTag kind={snap.soil.confirmedReading ? "lab" : "estimate"} />
                </View>
                <Text style={styles.cardBody}>
                  {snap.soil.confirmedReading?.value != null
                    ? `Confirmed Lab pH ${snap.soil.confirmedReading.value} (${snap.soil.confirmedReading.sourceName})`
                    : "250 m map estimate only — scan Soil Health Card to verify NPK."}
                </Text>
              </Pressable>
            </Animated.View>

            <Animated.View entering={enterAnim(300)}>
              <Pressable onPress={() => router.push("/crops")} style={styles.dashCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.iconTitle}>
                    <Sprout size={18} color="#57B809" />
                    <Text style={styles.cardTitle}>{t.cropFit}</Text>
                  </View>
                  <ArrowRight size={16} color="#5C728A" />
                </View>
                {snap.crops.items.map((c) => (
                  <View key={c.cropId} style={styles.listRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowLabel}>{c.cropName.en}</Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {c.primaryReason}
                      </Text>
                    </View>
                    <Text style={styles.rowBadge}>{c.suitabilityLabel}</Text>
                  </View>
                ))}
              </Pressable>
            </Animated.View>

            <Animated.View entering={enterAnim(330)}>
              <Pressable onPress={() => router.push("/budget")} style={styles.dashCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.iconTitle}>
                    <Calculator size={18} color="#062756" />
                    <Text style={styles.cardTitle}>{t.budget}</Text>
                  </View>
                  <ArrowRight size={16} color="#5C728A" />
                </View>
                {snap.earnings.plan ? (
                  <Text style={styles.cardBody}>
                    {snap.earnings.plan.name} · Projected net{" "}
                    {snap.earnings.plan.isLoss
                      ? `Loss ${formatINR(Math.abs(snap.earnings.plan.projectedNetPaise))}`
                      : `+${formatINR(snap.earnings.plan.projectedNetPaise)}`}
                  </Text>
                ) : (
                  <Text style={styles.cardBody}>Tap to create a season budget plan for this farm.</Text>
                )}
              </Pressable>
            </Animated.View>

            <Animated.View entering={enterAnim(360)}>
              <Pressable onPress={() => router.push("/(tabs)/equipment")} style={styles.dashCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.iconTitle}>
                    <Tractor size={18} color="#007A6E" />
                    <Text style={styles.cardTitle}>{t.nearbyEquip}</Text>
                  </View>
                  <ArrowRight size={16} color="#5C728A" />
                </View>
                {snap.equipment.items.slice(0, 2).map((eq) => (
                  <View key={eq.id} style={styles.listRow}>
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {eq.title}
                    </Text>
                    <Text style={styles.rowValue}>
                      {formatINR(eq.totalPaise)}/d{eq.distanceKm != null ? ` · ~${eq.distanceKm} km` : ""}
                    </Text>
                  </View>
                ))}
              </Pressable>
            </Animated.View>
          </>
        )}
      </ScrollView>

      {/* Floating MOTI Bubble + Cutie Chidiya Mascot (Matches Website) */}
      <View style={styles.floatingDock} pointerEvents="box-none">
        {showBubble && (
          <View style={styles.motiBubble}>
            <View style={styles.bubbleHead}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Sparkles size={12} color="#57B809" />
                <Text style={styles.bubbleTitle}>MOTI</Text>
              </View>
              <Pressable onPress={() => setShowBubble(false)} style={{ padding: 2 }}>
                <X size={13} color="#5C728A" />
              </Pressable>
            </View>
            <Pressable onPress={() => router.push("/(tabs)/moti")}>
              <Text style={styles.bubbleText} numberOfLines={2}>
                Tap me to chat in Hinglish, Hindi, Marathi or check live farm updates!
              </Text>
            </Pressable>
          </View>
        )}

        <Pressable
          onPress={() => router.push("/(tabs)/moti")}
          accessibilityLabel="Open MOTI AI Assistant"
          style={styles.floatingMascotBtn}
        >
          <MotiMascot active={false} size={58} />
          <View style={styles.notifBadge}>
            <Text style={styles.notifText}>6</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  topHeader: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(6, 39, 86, 0.08)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBoxBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(6, 39, 86, 0.12)",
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
    borderColor: "rgba(6, 39, 86, 0.12)",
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
    borderColor: "rgba(6, 39, 86, 0.12)",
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
  scroll: { padding: 14, gap: 12, paddingBottom: 110 },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(6, 39, 86, 0.09)",
    overflow: "hidden",
  },
  heroTopStripe: {
    height: 3.5,
    backgroundColor: "#007A6E",
  },
  heroInner: { padding: 18, gap: 10 },
  demoStatusPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  greenDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#57B809" },
  demoStatusText: { fontSize: 11, fontWeight: "600", color: "#334E68" },
  heroFieldTitle: { fontSize: 22, fontWeight: "800", color: "#062756", lineHeight: 28 },
  heroFieldMeta: { fontSize: 13, color: "#334E68", lineHeight: 19 },
  actionWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  whiteBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(6, 39, 86, 0.14)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  whiteBtnText: { fontSize: 12, fontWeight: "600", color: "#062756" },
  mintBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ECFAD9",
    borderWidth: 1,
    borderColor: "#C7EE94",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mintBtnText: { fontSize: 12, fontWeight: "700", color: "#3E8805" },
  navyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#062756",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  navyBtnText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
  heroQuote: { fontSize: 12, fontStyle: "italic", color: "#334E68", lineHeight: 18 },
  accentBars: { flexDirection: "row", gap: 6, marginTop: 2 },
  barSeg: { height: 4, borderRadius: 4 },
  journeyGrid: { gap: 8 },
  journeyRow: { flexDirection: "row", gap: 8 },
  journeyCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(6, 39, 86, 0.09)",
    paddingHorizontal: 10,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  journeyStepPill: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#E0F2EF",
    justifyContent: "center",
    alignItems: "center",
  },
  journeyStepText: { fontSize: 11, fontWeight: "800", color: "#007A6E" },
  journeyTitle: { flex: 1, fontSize: 12, fontWeight: "700", color: "#062756" },
  kpiRow: { flexDirection: "row", gap: 10 },
  offlineBanner: { backgroundColor: "#FEF3C7", borderRadius: 12, padding: 10, gap: 4 },
  offlineText: { fontSize: 12, color: "#92400E", fontWeight: "600" },
  priorityCard: { backgroundColor: "#062756", borderRadius: 18, padding: 16, gap: 6 },
  priorityEyebrow: { fontSize: 10, fontWeight: "700", color: "#86EFAC", letterSpacing: 0.8 },
  priorityTitle: { fontSize: 18, fontWeight: "700", color: "#FFFFFF" },
  priorityReason: { fontSize: 13, color: "#CBE6DC", lineHeight: 19 },
  priorityCta: {
    alignSelf: "flex-start",
    backgroundColor: "#86EFAC",
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  priorityCtaText: { fontSize: 12, fontWeight: "800", color: "#062756" },
  dashCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(6, 39, 86, 0.09)",
    padding: 15,
    gap: 8,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  iconTitle: { flexDirection: "row", alignItems: "center", gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#062756" },
  cardBody: { fontSize: 13, color: "#334E68", lineHeight: 19 },
  listRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: "#F4F8F6",
  },
  rowLabel: { fontSize: 13, fontWeight: "700", color: "#062756" },
  rowSub: { fontSize: 11, color: "#5C728A" },
  rowBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#007A6E",
    backgroundColor: "#E0F2EF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  rowValue: { fontSize: 12, fontWeight: "700", color: "#007A6E" },
  floatingDock: {
    position: "absolute",
    right: 14,
    bottom: 20,
    alignItems: "flex-end",
    gap: 6,
  },
  motiBubble: {
    width: 215,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(6, 39, 86, 0.12)",
    padding: 10,
    gap: 4,
    shadowColor: "#062756",
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 5,
  },
  bubbleHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  bubbleTitle: { fontSize: 11, fontWeight: "800", color: "#062756" },
  bubbleText: { fontSize: 11, color: "#334E68", lineHeight: 15 },
  floatingMascotBtn: { position: "relative" },
  notifBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: "#062756",
    width: 19,
    height: 19,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  notifText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
});
