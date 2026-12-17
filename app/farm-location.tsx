import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { rentalText } from "@/i18n/rentalText";
import { farmwiseApi } from "@/services/api";
import { useAppStore } from "@/stores/useAppStore";

export default function FarmLocationScreen() {
  const { fieldId } = useLocalSearchParams<{ fieldId: string }>();
  const { locale, user, setActiveFieldId } = useAppStore();
  const tr = rentalText(locale);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fields = useQuery({ queryKey: ["fields", user?.id], enabled: Boolean(user),
    queryFn: ({ signal }) => farmwiseApi.getFields(signal).then((response) => response.fields) });
  const field = fields.data?.find((item) => item.id === fieldId);

  async function locate() {
    setBusy(true);
    setError("");
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) { setError(tr("denied")); return; }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLatitude(coords.latitude.toFixed(6));
      setLongitude(coords.longitude.toFixed(6));
    } catch { setError(tr("invalidGps")); }
    finally { setBusy(false); }
  }

  async function save() {
    if (!field) return;
    const lat = Number(latitude), lon = Number(longitude);
    if (!latitude.trim() || !longitude.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      setError(tr("invalidGps")); return;
    }
    setBusy(true);
    setError("");
    try {
      await farmwiseApi.updateField(field.id, { version: field.version, savePin: true, point: { lat, lon } });
      setActiveFieldId(field.id);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["assets"] }), queryClient.invalidateQueries({ queryKey: ["fields"] })]);
      router.replace("/(tabs)/equipment");
    } catch { setError(tr("failed")); void fields.refetch(); }
    finally { setBusy(false); }
  }

  return <ScrollView style={styles.page} contentContainerStyle={styles.body}>
    <Text accessibilityRole="header" style={styles.title}>{tr("setFarm")}</Text>
    {field && <Text style={styles.text}>{field.name}</Text>}
    <Text style={styles.text}>{tr("pinEditorHelp")}</Text>
    {fields.isLoading && <ActivityIndicator color="#007A6E" />}
    <TextInput accessibilityLabel={tr("latitude")} placeholder={tr("latitude")} value={latitude} onChangeText={setLatitude} style={styles.input} />
    <TextInput accessibilityLabel={tr("longitude")} placeholder={tr("longitude")} value={longitude} onChangeText={setLongitude} style={styles.input} />
    <Pressable accessibilityRole="button" style={styles.secondary} disabled={busy} onPress={() => void locate()}><Text style={styles.text}>{tr("useGps")}</Text></Pressable>
    <Pressable accessibilityRole="button" style={[styles.button, (busy || !field) && styles.disabled]} disabled={busy || !field} onPress={() => void save()}><Text style={styles.buttonLabel}>{tr("save")}</Text></Pressable>
    <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => router.replace("/(tabs)/equipment")}><Text style={styles.text}>{tr("close")}</Text></Pressable>
    {(error || (fields.isFetched && !field)) && <Text accessibilityRole="alert" style={styles.error}>{error || tr("failed")}</Text>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F4F8F6" }, body: { padding: 24, paddingTop: 64, gap: 14 },
  title: { fontSize: 24, fontWeight: "800", color: "#062756" }, text: { color: "#173C50", fontSize: 16 },
  input: { minHeight: 48, padding: 12, borderColor: "#AFC8BF", borderWidth: 1, borderRadius: 10, backgroundColor: "#FFFFFF", color: "#062756" },
  secondary: { minHeight: 48, justifyContent: "center" }, button: { minHeight: 48, backgroundColor: "#007A6E", borderRadius: 10, alignItems: "center", justifyContent: "center" },
  disabled: { opacity: 0.5 }, buttonLabel: { color: "#FFFFFF", fontWeight: "700", fontSize: 16 }, error: { color: "#B91C1C" },
});
