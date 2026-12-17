import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS, RADII } from "@/theme/tokens";

export type ProvenanceKind =
  | "lab"
  | "estimate"
  | "live"
  | "cached"
  | "historical"
  | "demo"
  | "unavailable";

const MAP: Record<ProvenanceKind, { label: string; bg: string; fg: string }> = {
  lab: { label: "Laboratory measurement", bg: COLORS.positiveBg, fg: COLORS.positive },
  estimate: { label: "Regional 250 m estimate", bg: COLORS.ivory, fg: COLORS.earth },
  live: { label: "Live Open-Meteo", bg: COLORS.positiveBg, fg: COLORS.positive },
  cached: { label: "Cached offline", bg: COLORS.cautionBg, fg: COLORS.caution },
  historical: { label: "Historical reference", bg: COLORS.ivory, fg: COLORS.textSecondary },
  demo: { label: "Demo listing", bg: COLORS.cautionBg, fg: COLORS.caution },
  unavailable: { label: "Unavailable", bg: COLORS.dangerBg, fg: COLORS.danger },
};

export function ProvenanceTag({ kind, labelOverride }: { kind: ProvenanceKind; labelOverride?: string }) {
  const cfg = MAP[kind];
  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.text, { color: cfg.fg }]}>{labelOverride ?? cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  text: {
    fontSize: 10,
    fontWeight: "700",
  },
});
