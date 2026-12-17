import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ChevronDown, MapPin, Ruler, Sprout, X } from "lucide-react-native";
import { COLORS, RADII } from "@/theme/tokens";
import { useAppStore } from "@/stores/useAppStore";
import type { FieldSummary } from "@/types/api";

interface ActiveFarmHeaderProps {
  fields: FieldSummary[];
  onAddFarm?: () => void;
}

export function ActiveFarmHeader({ fields, onAddFarm }: ActiveFarmHeaderProps) {
  const { activeFieldId, setActiveFieldId } = useAppStore();
  const [open, setOpen] = useState(false);

  const current = fields.find((f) => f.id === activeFieldId) ?? fields[0];
  if (!current) return null;

  const locationText = current.village
    ? `${current.village.nameEn}, ${current.village.districtNameEn}`
    : current.villageCode;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Active farm ${current.name}. Tap to switch farm.`}
        style={styles.bar}
      >
        <View style={styles.left}>
          <View style={styles.row}>
            <Text style={styles.farmName} numberOfLines={1}>
              {current.name}
            </Text>
            <ChevronDown size={18} color={COLORS.forest} />
          </View>
          <View style={styles.metaRow}>
            <MapPin size={13} color={COLORS.olive} />
            <Text style={styles.metaText} numberOfLines={1}>
              {locationText}
            </Text>
            <Text style={styles.dot}>·</Text>
            <Ruler size={13} color={COLORS.earth} />
            <Text style={styles.metaText}>{current.areaAcres} ac</Text>
            {current.plannedCrop ? (
              <>
                <Text style={styles.dot}>·</Text>
                <Sprout size={13} color={COLORS.positive} />
                <Text style={styles.metaText}>{current.plannedCrop}</Text>
              </>
            ) : null}
          </View>
        </View>
        <View style={styles.seasonBadge}>
          <Text style={styles.seasonText}>{current.season.toUpperCase()}</Text>
        </View>
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select Active Farm</Text>
              <Pressable onPress={() => setOpen(false)} style={styles.closeBtn}>
                <X size={20} color={COLORS.textPrimary} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {fields.map((f) => {
                const selected = f.id === current.id;
                const loc = f.village ? `${f.village.nameEn}, ${f.village.districtNameEn}` : f.villageCode;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => {
                      setActiveFieldId(f.id);
                      setOpen(false);
                    }}
                    style={[styles.option, selected && styles.optionActive]}
                  >
                    <Text style={styles.optionTitle}>{f.name}</Text>
                    <Text style={styles.optionSub}>
                      {loc} · {f.areaAcres} acres · {f.season}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {onAddFarm && (
              <Pressable
                onPress={() => {
                  setOpen(false);
                  onAddFarm();
                }}
                style={styles.addBtn}
              >
                <Text style={styles.addBtnText}>+ Add or Manage Farms</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  left: { flex: 1, gap: 3 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  farmName: { fontSize: 16, fontWeight: "700", color: COLORS.textPrimary },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4 },
  metaText: { fontSize: 12, color: COLORS.textSecondary },
  dot: { fontSize: 12, color: COLORS.textMuted },
  seasonBadge: {
    backgroundColor: COLORS.ivory,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  seasonText: { fontSize: 10, fontWeight: "700", color: COLORS.forest },
  backdrop: { flex: 1, backgroundColor: "rgba(16,37,28,0.45)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: 20,
    gap: 12,
  },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: COLORS.textPrimary },
  closeBtn: { padding: 6 },
  option: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  optionActive: { borderColor: COLORS.forest, backgroundColor: COLORS.ivory },
  optionTitle: { fontSize: 15, fontWeight: "700", color: COLORS.textPrimary },
  optionSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  addBtn: {
    backgroundColor: COLORS.forest,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: "center",
  },
  addBtnText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
});
