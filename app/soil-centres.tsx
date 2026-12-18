import React from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, FlaskConical, MapPin, Navigation, UploadCloud } from "lucide-react-native";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { GuidanceTarget } from "@/components/AgentGuidanceContext";

export default function SoilCentresScreen() {
  const router = useRouter();
  const { activeFieldId, locale } = useAppStore();

  const centresQuery = useQuery({
    queryKey: ["soil-centres", activeFieldId],
    queryFn: ({ signal }) => farmwiseApi.getSoilCentres(activeFieldId, signal),
  });

  const data = centresQuery.data;

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <MobileSectionBanner
          eyebrow="Soil Health Card & Labs"
          title="Find Soil Testing Centres"
          subtitle="Verified public soil testing laboratories and KVK centres near your registered farm."
          variant="soil"
        >
          <View style={styles.btnRow}>
            <Pressable style={styles.primaryBtn} onPress={() => router.push("/scanner")}>
              <UploadCloud size={15} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Upload Soil Report</Text>
            </Pressable>
            <Pressable
              style={styles.outlineBtn}
              onPress={() => Linking.openURL(data?.officialShcPortal ?? "https://soilhealth.dac.gov.in/").catch(() => {})}
            >
              <ExternalLink size={14} color="#062756" />
              <Text style={styles.outlineBtnText}>Official SHC Portal</Text>
            </Pressable>
          </View>
        </MobileSectionBanner>

        {data && !data.hasSavedPin && (
          <View style={styles.warnCard}>
            <Text style={styles.warnText}>
              Save your farm GPS pin to see straight-line distances to each testing centre.
            </Text>
            {activeFieldId && (
              <Pressable
                style={styles.primaryBtn}
                onPress={() => router.push({ pathname: "/farm-location", params: { fieldId: activeFieldId } })}
              >
                <Text style={styles.primaryBtnText}>Set Farm Location</Text>
              </Pressable>
            )}
          </View>
        )}

        {centresQuery.isLoading && <ActivityIndicator color="#007A6E" />}
        {centresQuery.error && (
          <Text style={styles.errorText}>
            {centresQuery.error instanceof Error ? centresQuery.error.message : "Could not load soil centres."}
          </Text>
        )}

        <GuidanceTarget id="soil_centres_list">
          <View style={{ gap: 12 }}>
            {data?.centres.map((centre) => (
              <View key={centre.id} style={styles.card}>
                <View style={styles.topRow}>
                  <Text style={styles.tag}>
                    {centre.institutionType === "kvk" ? "ICAR KVK" : "GOVT SOIL LAB"}
                  </Text>
                  {centre.distanceKm !== null && (
                    <Text style={styles.distBadge}>{centre.distanceKm} km straight-line</Text>
                  )}
                </View>

                <Text style={styles.title}>{centre.name[locale] ?? centre.name["en-IN"]}</Text>
                <View style={styles.locRow}>
                  <MapPin size={14} color="#007A6E" />
                  <Text style={styles.address}>{centre.address}</Text>
                </View>

                <View style={{ gap: 4 }}>
                  {centre.services.map((srv, idx) => (
                    <Text key={idx} style={styles.serviceLine}>• {srv}</Text>
                  ))}
                </View>

                <View style={styles.noteBox}>
                  <Text style={styles.noteText}>Hours: {centre.hoursNote}</Text>
                  <Text style={styles.noteText}>Fees: {centre.feeNote}</Text>
                </View>

                <View style={styles.btnRow}>
                  <Pressable
                    style={styles.primaryBtn}
                    onPress={() => Linking.openURL(centre.directionsUrl).catch(() => {})}
                  >
                    <Navigation size={14} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Directions</Text>
                  </Pressable>
                  <Pressable
                    style={styles.outlineBtn}
                    onPress={() => Linking.openURL(centre.officialPortalUrl).catch(() => {})}
                  >
                    <ExternalLink size={14} color="#062756" />
                    <Text style={styles.outlineBtnText}>Portal</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        </GuidanceTarget>

        {data?.samplingGuide && (
          <View style={styles.card}>
            <View style={styles.locRow}>
              <FlaskConical size={16} color="#007A6E" />
              <Text style={styles.title}>How to Collect & Upload Soil Sample</Text>
            </View>
            {data.samplingGuide.map((step, idx) => (
              <Text key={idx} style={styles.serviceLine}>
                {idx + 1}. {step}
              </Text>
            ))}
          </View>
        )}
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
    padding: 15,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    gap: 10,
  },
  warnCard: {
    backgroundColor: "#ECFAD9",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#C7EE94",
    gap: 10,
  },
  warnText: { fontSize: 13, fontWeight: "600", color: "#062756" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tag: {
    fontSize: 10,
    fontWeight: "800",
    color: "#007A6E",
    backgroundColor: "#E0F2EF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  distBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#062756",
    backgroundColor: "#F4F8F6",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#DCE7E1",
  },
  title: { fontSize: 16, fontWeight: "800", color: "#062756" },
  locRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  address: { flex: 1, fontSize: 12, color: "#334E68", lineHeight: 18 },
  serviceLine: { fontSize: 12, color: "#334E68", lineHeight: 18 },
  noteBox: {
    backgroundColor: "#F4F8F6",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    gap: 4,
  },
  noteText: { fontSize: 11, color: "#5C728A", lineHeight: 16 },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#007A6E",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE7E1",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  outlineBtnText: { color: "#062756", fontSize: 13, fontWeight: "700" },
  errorText: { color: "#9D2020", fontSize: 13 },
});
