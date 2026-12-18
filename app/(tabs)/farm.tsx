import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Location from "expo-location";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Crosshair, MapPin, Pencil, Plus } from "lucide-react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { RentalFieldMap } from "@/components/RentalFieldMap";
import type { FieldSummary, VillageMeta } from "@/types/api";

// Offline fallback only. The live village directory is loaded from /locations.
const FALLBACK_VILLAGES: VillageMeta[] = [
  { villageCode: "548101", nameEn: "Phulambri", talukaNameEn: "Phulambri", districtNameEn: "Chhatrapati Sambhajinagar", districtCode: "MH-AUR", centroid: { lat: 19.95, lon: 75.30 } },
  { villageCode: "549458", nameEn: "Bidkin", talukaNameEn: "Paithan", districtNameEn: "Chhatrapati Sambhajinagar", districtCode: "MH-AUR", centroid: { lat: 19.7045, lon: 75.3006 } },
  { villageCode: "548201", nameEn: "Pimpri Raja", talukaNameEn: "Aurangabad", districtNameEn: "Chhatrapati Sambhajinagar", districtCode: "MH-AUR", centroid: { lat: 19.88, lon: 75.34 } },
  { villageCode: "548102", nameEn: "Wadod Bazar", talukaNameEn: "Phulambri", districtNameEn: "Chhatrapati Sambhajinagar", districtCode: "MH-AUR", centroid: { lat: 20.08, lon: 75.42 } },
  { villageCode: "548401", nameEn: "Lasur Station", talukaNameEn: "Gangapur", districtNameEn: "Chhatrapati Sambhajinagar", districtCode: "MH-AUR", centroid: { lat: 19.93, lon: 74.98 } },
];

export default function MyFarmScreen() {
  const { add } = useLocalSearchParams<{ add?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const reduced = useReducedMotion();
  const { user, activeFieldId, setActiveFieldId } = useAppStore();
  const [showCreate, setShowCreate] = useState(add === "1");
  const [editingField, setEditingField] = useState<FieldSummary | null>(null);
  const [name, setName] = useState("");
  const [villageCode, setVillageCode] = useState("548101");
  const [area, setArea] = useState("2");
  const [season, setSeason] = useState<"kharif" | "rabi" | "summer">("kharif");
  const [waterReliability, setWaterReliability] = useState<"reliable" | "uncertain" | "rainfed_only">("uncertain");
  const [drainage, setDrainage] = useState<"well_drained" | "moderate" | "poor">("moderate");
  const [plannedCrop, setPlannedCrop] = useState("Soybean");
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [gpsPoint, setGpsPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [villageSearch, setVillageSearch] = useState("");

  const fieldsQuery = useQuery({
    queryKey: ["fields", user?.id],
    enabled: Boolean(user),
    queryFn: ({ signal }) => farmwiseApi.getFields(signal).then((r) => r.fields),
  });

  const locationsQuery = useQuery({
    queryKey: ["locations"],
    queryFn: ({ signal }) => farmwiseApi.searchLocations(undefined, signal).then((r) => r.villages),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      farmwiseApi.createField({
        name: name.trim() || "My Farm Plot",
        villageCode,
        area: Number(area) || 2,
        areaUnit: "acre",
        season,
        waterSource: waterReliability === "rainfed_only" ? "Rainfed" : "Borewell",
        waterReliability,
        drainage,
        plannedCrop: plannedCrop.trim() || undefined,
        point: gpsPoint ?? undefined,
        savePin: Boolean(gpsPoint),
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["fields"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["plans"] });
      qc.invalidateQueries({ queryKey: ["sales"] });
      setActiveFieldId(res.field.id);
      setShowCreate(false);
      setEditingField(null);
      setName("");
      if (add === "1") router.replace(gpsPoint ? "/(tabs)/equipment" : { pathname: "/farm-location", params: { fieldId: res.field.id } });
    },
    onError: (err) => {
      Alert.alert("Could not save farm", err instanceof Error ? err.message : "Try again.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editingField) throw new Error("No farm selected for editing.");
      return farmwiseApi.updateField(editingField.id, {
        version: editingField.version,
        name: name.trim() || editingField.name,
        villageCode,
        area: Number(area) || editingField.areaAcres,
        areaUnit: "acre",
        season,
        waterSource: waterReliability === "rainfed_only" ? "Rainfed" : "Borewell",
        waterReliability,
        drainage,
        plannedCrop: plannedCrop.trim() || null,
        ...(gpsPoint ? { point: gpsPoint, savePin: true } : {}),
      });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["fields"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["plans"] });
      qc.invalidateQueries({ queryKey: ["sales"] });
      setActiveFieldId(res.field.id);
      setEditingField(null);
      setShowCreate(false);
      setGpsPoint(null);
      setGpsStatus(null);
      Alert.alert("Farm updated", `${res.field.name} details saved.`);
    },
    onError: (err) => {
      Alert.alert("Could not update farm", err instanceof Error ? err.message : "Refresh and try again.");
    },
  });

  const startCreate = () => {
    setEditingField(null);
    setShowCreate((v) => !v);
    setName("");
    setVillageCode("548101");
    setArea("2");
    setSeason("kharif");
    setWaterReliability("uncertain");
    setDrainage("moderate");
    setPlannedCrop("Soybean");
    setGpsPoint(null);
    setGpsStatus(null);
  };

  const startEdit = (f: typeof fields[number]) => {
    setShowCreate(true);
    setEditingField(f);
    setName(f.name);
    setVillageCode(f.villageCode || "548101");
    setArea(String(f.areaAcres ?? 2));
    setSeason(f.season ?? "kharif");
    setWaterReliability(
      f.waterReliability === "reliable" || f.waterReliability === "rainfed_only"
        ? f.waterReliability
        : "uncertain"
    );
    setDrainage(
      f.drainage === "well_drained" || f.drainage === "poor" ? f.drainage : "moderate"
    );
    setPlannedCrop(f.plannedCrop ?? "");
    setGpsPoint(null);
    setGpsStatus(null);
  };

  const detectLocation = async () => {
    setGpsStatus("Requesting location permission...");
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      setGpsStatus("Permission denied. Confirm your village manually below.");
      return;
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    setGpsPoint({ lat, lon });
    try {
      const resolved = await farmwiseApi.resolveCoordinates(lat, lon);
      if (resolved.valid && resolved.village) {
        setVillageCode(resolved.village.villageCode);
        setGpsStatus(`Detected ${resolved.village.nameEn}, ${resolved.village.districtNameEn}. Confirm below.`);
      }
    } catch {
      setGpsStatus(`GPS (${lat.toFixed(3)}, ${lon.toFixed(3)}) could not be matched to a directory village; pick village manually.`);
    }
  };

  const fields = fieldsQuery.data ?? [];
  const villages = locationsQuery.data && locationsQuery.data.length > 0 ? locationsQuery.data : FALLBACK_VILLAGES;
  const filteredVillages = villages.filter((v) => {
    const q = villageSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      v.nameEn.toLowerCase().includes(q) ||
      v.talukaNameEn.toLowerCase().includes(q) ||
      v.districtNameEn.toLowerCase().includes(q) ||
      v.villageCode.includes(q)
    );
  });
  const selectedVillage = villages.find((v) => v.villageCode === villageCode) ?? villages[0];

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView contentContainerStyle={styles.scroll}>
        <MobileSectionBanner
          eyebrow="Step 1 · Field profile & boundaries"
          title="Manage your farmland plots"
          subtitle="Switch active farms or confirm GPS vs. manual village coordinates."
          variant="farm"
        >
          <Pressable onPress={startCreate} style={styles.addBtn}>
            <Plus size={15} color="#FFFFFF" />
            <Text style={styles.addBtnText}>{showCreate && !editingField ? "Close form" : "Add new farm"}</Text>
          </Pressable>
        </MobileSectionBanner>

        {showCreate && (
          <Animated.View entering={reduced ? undefined : FadeInDown.duration(260)} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.sectionTitle}>
                {editingField ? `Edit ${editingField.name}` : "Register New Farmland"}
              </Text>
              <Pressable
                onPress={() => {
                  setShowCreate(false);
                  setEditingField(null);
                }}
              >
                <Text style={styles.cancelLink}>Cancel</Text>
              </Pressable>
            </View>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Farm name (e.g. North Black Soil Plot)"
              style={styles.input}
            />
            <TextInput
              value={area}
              onChangeText={setArea}
              keyboardType="numeric"
              placeholder="Area in acres"
              style={styles.input}
            />
            <TextInput
              value={plannedCrop}
              onChangeText={setPlannedCrop}
              placeholder="Planned crop (Soybean, Rice, Onion)"
              style={styles.input}
            />

            <Pressable onPress={detectLocation} style={styles.gpsBtn}>
              <Crosshair size={16} color="#007A6E" />
              <Text style={styles.gpsText}>Use Current GPS Location</Text>
            </Pressable>
            {gpsStatus && <Text style={styles.note}>{gpsStatus}</Text>}

            <Text style={styles.label}>Pin Your Farm on Map (tap anywhere to drop pin)</Text>
            <RentalFieldMap
              origin={
                gpsPoint
                  ? [gpsPoint.lon, gpsPoint.lat]
                  : [selectedVillage.centroid.lon, selectedVillage.centroid.lat]
              }
              pinCoords={gpsPoint ? [gpsPoint.lon, gpsPoint.lat] : null}
              defaultLayer="satellite"
              label="Tap map to set farm pin"
              recenterLabel="Center"
              onMapPress={async ([lon, lat]) => {
                setGpsPoint({ lat, lon });
                setGpsStatus(`Map pin selected: ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
                try {
                  const resolved = await farmwiseApi.resolveCoordinates(lat, lon);
                  if (resolved.valid && resolved.village) {
                    setVillageCode(resolved.village.villageCode);
                    setGpsStatus(`Pinned near ${resolved.village.nameEn}, ${resolved.village.districtNameEn} (${lat.toFixed(4)}, ${lon.toFixed(4)})`);
                  }
                } catch {}
              }}
            />

            <Text style={styles.label}>Confirm Village (even if away from farm)</Text>
            <TextInput
              value={villageSearch}
              onChangeText={setVillageSearch}
              placeholder="Search village, taluka or district"
              style={styles.input}
            />
            <View style={styles.pillWrap}>
              {filteredVillages.map((v) => (
                <Pressable
                  key={v.villageCode}
                  onPress={() => setVillageCode(v.villageCode)}
                  style={[styles.pill, villageCode === v.villageCode && styles.pillActive]}
                >
                  <Text style={[styles.pillText, villageCode === v.villageCode && styles.pillTextActive]}>
                    {v.nameEn} · {v.talukaNameEn}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Season · Water · Drainage</Text>
            <View style={styles.pillWrap}>
              {(["kharif", "rabi", "summer"] as const).map((s) => (
                <Pressable key={s} onPress={() => setSeason(s)} style={[styles.pill, season === s && styles.pillActive]}>
                  <Text style={[styles.pillText, season === s && styles.pillTextActive]}>{s}</Text>
                </Pressable>
              ))}
              {(["reliable", "uncertain", "rainfed_only"] as const).map((w) => (
                <Pressable
                  key={w}
                  onPress={() => setWaterReliability(w)}
                  style={[styles.pill, waterReliability === w && styles.pillActive]}
                >
                  <Text style={[styles.pillText, waterReliability === w && styles.pillTextActive]}>
                    {w.replace("_", " ")}
                  </Text>
                </Pressable>
              ))}
              {(["well_drained", "moderate", "poor"] as const).map((d) => (
                <Pressable
                  key={d}
                  onPress={() => setDrainage(d)}
                  style={[styles.pill, drainage === d && styles.pillActive]}
                >
                  <Text style={[styles.pillText, drainage === d && styles.pillTextActive]}>
                    {d.replace("_", " ")}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              onPress={() => (editingField ? updateMutation.mutate() : createMutation.mutate())}
              disabled={createMutation.isPending || updateMutation.isPending}
              style={styles.saveBtn}
            >
              {createMutation.isPending || updateMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>{editingField ? "Save Farm Changes" : "Save Farm"}</Text>
              )}
            </Pressable>
          </Animated.View>
        )}

        {fields.map((f, idx) => {
          const isActive = f.id === activeFieldId;
          return (
            <Animated.View
              key={f.id}
              entering={reduced ? undefined : FadeInDown.duration(280).delay(idx * 50)}
            >
              <Pressable
                onPress={() => setActiveFieldId(f.id)}
                style={[styles.card, isActive && styles.cardActive]}
              >
                <View style={styles.topRow}>
                  <Text style={styles.farmTitle}>{f.name}</Text>
                  {isActive && (
                    <View style={styles.activePill}>
                      <Text style={styles.activeBadge}>ACTIVE FARM</Text>
                    </View>
                  )}
                </View>
                <View style={styles.meta}>
                  <MapPin size={14} color="#007A6E" />
                  <Text style={styles.metaText}>
                    {f.village ? `${f.village.nameEn}, ${f.village.districtNameEn}` : f.villageCode}
                  </Text>
                </View>
                <Text style={styles.metaText}>
                  {f.areaAcres} acres · {f.season} · Water: {f.waterReliability} · Crop: {f.plannedCrop ?? "Unset"}
                </Text>
                <View style={styles.cardActions}>
                  <Pressable
                    onPress={() => startEdit(f)}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${f.name}`}
                    style={styles.editBtn}
                  >
                    <Pencil size={14} color="#062756" />
                    <Text style={styles.editBtnText}>Edit farm</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => router.push({ pathname: "/farm-location", params: { fieldId: f.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`Pin location for ${f.name}`}
                    style={styles.pinBtn}
                  >
                    <MapPin size={14} color="#007A6E" />
                    <Text style={styles.pinBtnText}>{f.hasSavedPin ? "Update GPS pin" : "Set farm pin"}</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  addBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#007A6E",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 4,
  },
  addBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    padding: 16,
    gap: 8,
  },
  cardActive: { borderColor: "#57B809", borderWidth: 2, backgroundColor: "#FCFFF8" },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: "#062756" },
  input: {
    backgroundColor: "#F4F8F6",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DCE7E1",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#062756",
  },
  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#E0F2EF",
    borderRadius: 10,
    padding: 12,
  },
  gpsText: { fontSize: 13, fontWeight: "700", color: "#007A6E" },
  note: { fontSize: 12, color: "#007A6E" },
  label: { fontSize: 12, fontWeight: "700", color: "#5C728A", marginTop: 4 },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#F4F8F6",
    borderWidth: 1,
    borderColor: "#DCE7E1",
  },
  pillActive: { backgroundColor: "#062756", borderColor: "#062756" },
  pillText: { fontSize: 12, color: "#062756" },
  pillTextActive: { color: "#FFFFFF", fontWeight: "700" },
  saveBtn: { backgroundColor: "#062756", borderRadius: 10, paddingVertical: 14, alignItems: "center" },
  saveBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  farmTitle: { fontSize: 16, fontWeight: "700", color: "#062756" },
  activePill: { backgroundColor: "#ECFAD9", borderWidth: 1, borderColor: "#C7EE94", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  activeBadge: { fontSize: 10, fontWeight: "800", color: "#3E8805" },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 13, color: "#334E68" },
  cancelLink: { fontSize: 13, fontWeight: "700", color: "#5C728A" },
  cardActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  editBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F4F8F6",
    borderWidth: 1,
    borderColor: "#DCE7E1",
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  editBtnText: { fontSize: 12, fontWeight: "700", color: "#062756" },
  pinBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E0F2EF",
    borderWidth: 1,
    borderColor: "#B7E3DC",
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pinBtnText: { fontSize: 12, fontWeight: "700", color: "#007A6E" },
});
