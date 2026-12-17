import React, { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Camera, FileUp, Image as ImageIcon, MessageSquareText } from "lucide-react-native";
import { TRANSLATIONS } from "@/i18n/translations";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import type { SoilReportDoc } from "@/types/api";

export default function ScannerScreen() {
  const router = useRouter();
  const { locale, activeFieldId } = useAppStore();
  const t = TRANSLATIONS[locale].soil;

  const [uploading, setUploading] = useState(false);
  const [report, setReport] = useState<SoilReportDoc | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submitAsset = async (fileName: string, mimeType?: string, base64?: string | null) => {
    if (!activeFieldId) {
      Alert.alert("Select a farm", "Please select or create a farm in My Farm first.");
      return;
    }
    setErrorMsg(null);
    setUploading(true);
    try {
      const res = await farmwiseApi.extractReport({
        fieldId: activeFieldId,
        fileName,
        mimeType,
        fileBase64: base64 ? `data:${mimeType || "image/jpeg"};base64,${base64}` : undefined,
        manualOnly: !base64,
      });
      setReport(res.report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not process report.");
    } finally {
      setUploading(false);
    }
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera Permission", "Allow camera access or pick an existing file.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7 });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      await submitAsset(a.fileName || "soil-card-photo.jpg", a.mimeType || "image/jpeg", a.base64);
    }
  };

  const pickGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.7 });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      await submitAsset(a.fileName || "soil-card-gallery.jpg", a.mimeType || "image/jpeg", a.base64);
    }
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/*"] });
    if (!result.canceled && result.assets[0]) {
      await submitAsset(result.assets[0].name, result.assets[0].mimeType || "application/pdf", null);
    }
  };

  const confirmReport = async () => {
    if (!report) return;
    setUploading(true);
    try {
      const res = await farmwiseApi.confirmReport(report.id, {
        labName: report.labName,
        testDate: report.testDate,
        readings: report.readings,
      });
      setReport(res.report);
      Alert.alert("Saved", "Soil Health Card readings confirmed for this farm.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not confirm report.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <MobileSectionBanner
        eyebrow="AI Soil Report Analyzer"
        title={t.scanCard}
        subtitle="Upload or photograph your Soil Health Card. Review extracted readings before saving; missing values are never fabricated."
        variant="soil"
      />

      <View style={styles.actions}>
        <Pressable onPress={takePhoto} style={styles.actionBtn}>
          <Camera size={20} color="#FFFFFF" />
          <Text style={styles.actionText}>Capture with Camera</Text>
        </Pressable>
        <Pressable onPress={pickGallery} style={styles.secondaryBtn}>
          <ImageIcon size={20} color="#062756" />
          <Text style={styles.secondaryText}>Select from Gallery</Text>
        </Pressable>
        <Pressable onPress={pickDocument} style={styles.secondaryBtn}>
          <FileUp size={20} color="#062756" />
          <Text style={styles.secondaryText}>Upload PDF Document</Text>
        </Pressable>
      </View>

      {uploading && <ActivityIndicator size="large" color="#007A6E" />}
      {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}

      {report && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Extracted Readings ({report.status === "confirmed" ? "Confirmed" : "Review Draft"})
          </Text>
          {report.readings.map((r) => (
            <View key={r.key} style={styles.row}>
              <Text style={styles.rowLabel}>{r.label}</Text>
              <Text style={styles.rowVal}>
                {r.value !== null ? `${r.value} ${r.unit}` : "Missing"}
              </Text>
            </View>
          ))}

          {report.status === "draft" && (
            <Pressable onPress={confirmReport} style={styles.actionBtn}>
              <Text style={styles.actionText}>Confirm & Save to Active Farm</Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => router.push({ pathname: "/(tabs)/moti", params: { reportId: report.id } })}
            style={styles.motiBtn}
          >
            <MessageSquareText size={18} color="#3E8805" />
            <Text style={styles.motiText}>{t.understandWithMoti}</Text>
          </Pressable>
        </View>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  actions: { gap: 10 },
  actionBtn: { backgroundColor: "#062756", borderRadius: 12, paddingVertical: 14, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  actionText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  secondaryBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DCE7E1", borderRadius: 12, paddingVertical: 14, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  secondaryText: { color: "#062756", fontSize: 14, fontWeight: "700" },
  error: { color: "#DC2626", fontSize: 13 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 10, borderWidth: 1, borderColor: "#DCE7E1" },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#062756" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F4F8F6" },
  rowLabel: { fontSize: 13, color: "#062756" },
  rowVal: { fontSize: 13, fontWeight: "700", color: "#007A6E" },
  motiBtn: { backgroundColor: "#ECFAD9", borderWidth: 1, borderColor: "#C7EE94", borderRadius: 12, paddingVertical: 14, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 4 },
  motiText: { color: "#3E8805", fontSize: 14, fontWeight: "700" },
});
