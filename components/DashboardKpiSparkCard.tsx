import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

interface DashboardKpiSparkCardProps {
  title: string;
  value: string;
  caption: string;
  tone: "navy" | "teal" | "leaf" | "emerald";
  series: number[];
}

const TONE = {
  navy: { stroke: "#062756", bg: "#E6ECF5", badge: "#062756" },
  teal: { stroke: "#007A6E", bg: "#E0F2EF", badge: "#007A6E" },
  leaf: { stroke: "#57B809", bg: "#ECFAD9", badge: "#3E8805" },
  emerald: { stroke: "#16A34A", bg: "#E4F6EC", badge: "#15803D" },
};

function makeSparkPaths(values: number[], width: number, height: number) {
  const safe = values.length >= 2 ? values : [10, 12, 11, 14, 15];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const range = max - min || 1;
  const pts = safe.map((v, i) => ({
    x: (i / (safe.length - 1)) * width,
    y: height - 4 - ((v - min) / range) * (height - 8),
  }));

  let line = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const cx = ((pts[i].x + pts[i + 1].x) / 2).toFixed(1);
    line += ` C ${cx} ${pts[i].y.toFixed(1)}, ${cx} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  return { line, area };
}

export function DashboardKpiSparkCard({
  title,
  value,
  caption,
  tone,
  series,
}: DashboardKpiSparkCardProps) {
  const c = TONE[tone];
  const { line, area } = makeSparkPaths(series, 120, 34);
  const gradId = `spark-${tone}`;

  return (
    <View style={styles.card}>
      <View style={[styles.pill, { backgroundColor: c.bg }]}>
        <Text style={[styles.pillText, { color: c.badge }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.caption} numberOfLines={1}>
        {caption}
      </Text>
      <Svg width="100%" height={34} viewBox="0 0 120 34" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.stroke} stopOpacity="0.22" />
            <Stop offset="1" stopColor={c.stroke} stopOpacity="0.01" />
          </LinearGradient>
        </Defs>
        <Path d={area} fill={`url(#${gradId})`} />
        <Path d={line} fill="none" stroke={c.stroke} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: "46%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(6, 39, 86, 0.09)",
    padding: 13,
    gap: 4,
  },
  pill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillText: { fontSize: 10, fontWeight: "700" },
  value: { fontSize: 18, fontWeight: "800", color: "#062756", marginTop: 2 },
  caption: { fontSize: 11, color: "#5C728A", marginBottom: 4 },
});
