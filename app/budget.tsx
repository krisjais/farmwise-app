import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useAppStore } from "@/stores/useAppStore";
import { farmwiseApi } from "@/services/api";
import { MobileSectionBanner } from "@/components/MobileSectionBanner";
import { MobileAppHeader } from "@/components/MobileAppHeader";
import { GuidanceTarget, useAgentGuidance } from "@/components/AgentGuidanceContext";
import { calculateLocalBudget, formatINR } from "@/utils/format";
import type { CostLine } from "@/types/api";

const defaultCosts: CostLine[] = [
  { id: "seed", category: "seed", label: "Seeds & nursery", amountPaise: 420000, active: true },
  { id: "labour", category: "labour", label: "Labour", amountPaise: 1450000, active: true },
  { id: "inputs", category: "inputs", label: "Fertiliser & micronutrients", amountPaise: 680000, active: true },
  { id: "transport", category: "transport", label: "Transport & bags", amountPaise: 420000, active: true },
];

interface BudgetPlan {
  id: string;
  version: number;
  expectedSaleableQuintals: number;
  expectedPricePerQuintalPaise: number;
  costLines: CostLine[];
}

export default function BudgetScreen() {
  const { activeFieldId, user } = useAppStore();
  const plansQuery = useQuery({
    queryKey: ["plans", activeFieldId, user?.id],
    enabled: Boolean(activeFieldId),
    staleTime: 0,
    queryFn: ({ signal }) => farmwiseApi.getPlans(activeFieldId!, signal),
  });

  const plan = (plansQuery.data?.plans as BudgetPlan[] | undefined)?.[0];
  const unassigned = plansQuery.data?.unassignedRentals ?? [];
  const key = [user?.id, activeFieldId, plan?.id, plan?.version, ...unassigned.map(({ id }) => id)].join("|");
  return <BudgetEditor key={key} activeFieldId={activeFieldId} plan={plan} unassigned={unassigned} />;
}

function BudgetEditor({ activeFieldId, plan, unassigned }: {
  activeFieldId: string | null; plan?: BudgetPlan; unassigned: CostLine[];
}) {
  const qc = useQueryClient();
  const router = useRouter();
  const planId = plan?.id;
  const { prefillRequest, clearPrefill } = useAgentGuidance();
  const [yieldQ, setYieldQ] = useState(() => String(plan?.expectedSaleableQuintals ?? 20));
  const [priceRs, setPriceRs] = useState(() => String((plan?.expectedPricePerQuintalPaise ?? 200_000) / 100));
  const costLines = useMemo(() => [...(plan?.costLines ?? defaultCosts), ...unassigned], [plan?.costLines, unassigned]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!prefillRequest || prefillRequest.formId !== "budget_form") return;
    const vals = prefillRequest.values;
    if (typeof vals.expectedSaleableQuintals === "number" || typeof vals.expectedSaleableQuintals === "string") {
      setYieldQ(String(vals.expectedSaleableQuintals));
    }
    if (typeof vals.expectedPricePerQuintalRupees === "number" || typeof vals.expectedPricePerQuintalRupees === "string") {
      setPriceRs(String(vals.expectedPricePerQuintalRupees));
    }
    clearPrefill();
  }, [prefillRequest, clearPrefill]);

  const base = useMemo(
    () =>
      calculateLocalBudget({
        areaAcres: 2,
        expectedSaleableQuintals: Number(yieldQ) || 0,
        expectedPricePerQuintalPaise: (Number(priceRs) || 0) * 100,
        costLines,
      }),
    [yieldQ, priceRs, costLines]
  );

  const low = useMemo(
    () =>
      calculateLocalBudget({
        areaAcres: 2,
        expectedSaleableQuintals: (Number(yieldQ) || 0) * 0.8,
        expectedPricePerQuintalPaise: (Number(priceRs) || 0) * 85,
        costLines,
      }),
    [yieldQ, priceRs, costLines]
  );

  const high = useMemo(
    () =>
      calculateLocalBudget({
        areaAcres: 2,
        expectedSaleableQuintals: (Number(yieldQ) || 0) * 1.15,
        expectedPricePerQuintalPaise: (Number(priceRs) || 0) * 110,
        costLines,
      }),
    [yieldQ, priceRs, costLines]
  );

  const savePlan = async () => {
    if (!activeFieldId) return;
    setSaving(true);
    try {
      if (planId) {
        await farmwiseApi.savePlanScenario(planId, {
          expectedSaleableQuintals: Number(yieldQ) || 0,
          expectedPricePerQuintalPaise: Math.round((Number(priceRs) || 0) * 100),
          costLines,
        });
      } else {
        await farmwiseApi.createPlan({
          fieldId: activeFieldId,
          cropId: "soybean",
          name: "Mobile Season Plan",
          expectedSaleableQuintals: Number(yieldQ) || 0,
          expectedPricePerQuintalPaise: Math.round((Number(priceRs) || 0) * 100),
          costLines,
        });
      }
      qc.invalidateQueries({ queryKey: ["plans", activeFieldId] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      Alert.alert("Saved", "Season budget assumptions updated.");
    } catch (err) {
      Alert.alert("Error", err instanceof Error ? err.message : "Could not save plan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <MobileAppHeader />
      <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <MobileSectionBanner
        eyebrow="Step 3 · Season budget sheet"
        title="Season Budget & Break-Even"
        subtitle="Adjust harvest, expected price, and cost lines to test your risk scenarios. Never guaranteed income."
        variant="budget"
      />

      <GuidanceTarget id="budget_assumptions">
        <View style={styles.card}>
          <Text style={styles.label}>Expected Saleable Yield (quintals)</Text>
          <TextInput value={yieldQ} onChangeText={setYieldQ} keyboardType="numeric" style={styles.input} />
          <Text style={styles.label}>Expected Selling Price (₹ / quintal)</Text>
          <TextInput value={priceRs} onChangeText={setPriceRs} keyboardType="numeric" style={styles.input} />
        </View>
      </GuidanceTarget>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Cost Breakdown</Text>
        <Text style={styles.sub}>
          Actual: {formatINR(base.actualCostPaise)} · Projected: {formatINR(base.projectedCostPaise)}
        </Text>
        {costLines.map((line) => (
          <View key={line.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>{line.label}</Text>
              {planId && line.active && line.category === "equipment_estimate" && (
                <Pressable accessibilityRole="link" onPress={() => router.push({
                  pathname: "/(tabs)/equipment", params: { view: "list", planId, replaceLineId: line.id },
                })}>
                  <Text style={[styles.rowVal, { paddingVertical: 6 }]}>Replace with rental</Text>
                </Pressable>
              )}
            </View>
            <Text style={styles.rowVal}>{formatINR(line.amountPaise)}</Text>
          </View>
        ))}
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { fontWeight: "700" }]}>Total Active Costs</Text>
          <Text style={[styles.rowVal, { fontSize: 16 }]}>{formatINR(base.totalCostPaise)}</Text>
        </View>
        <Text style={styles.sub}>
          Break-even price: {base.breakEvenPerQuintalPaise ? `${formatINR(base.breakEvenPerQuintalPaise)}/q` : "—"} ·
          Break-even yield: {base.breakEvenQuintals ?? "—"} q
        </Text>
      </View>

      <View style={styles.riskCard}>
        <View style={styles.riskHeader}>
          <Text style={styles.riskHeaderTitle}>Scenario Risk Table</Text>
          <Text style={styles.riskHeaderSub}>1 quintal = 100 kg</Text>
        </View>
        <View style={{ padding: 14, gap: 6 }}>
          {[
            { label: "Conservative (-20% yield, -15% price)", r: low },
            { label: "Expected Base", r: base },
            { label: "Optimistic (+15% yield, +10% price)", r: high },
          ].map((s) => (
            <View key={s.label} style={styles.row}>
              <Text style={styles.rowLabel}>{s.label}</Text>
              <Text style={[styles.rowVal, s.r.isLoss && { color: "#DC2626" }]}>
                {s.r.isLoss ? `Loss ${formatINR(Math.abs(s.r.netPaise))}` : `+${formatINR(s.r.netPaise)}`}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <Pressable onPress={savePlan} disabled={saving} style={styles.saveBtn}>
        <Text style={styles.saveText}>{saving ? "Saving..." : "Save scenario version"}</Text>
      </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F8F6" },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  sub: { fontSize: 12, color: "#5C728A", lineHeight: 18 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, gap: 8, borderWidth: 1, borderColor: "#DCE7E1" },
  label: { fontSize: 12, fontWeight: "700", color: "#5C728A" },
  input: { backgroundColor: "#F4F8F6", borderRadius: 10, borderWidth: 1, borderColor: "#DCE7E1", paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: "#062756" },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#062756" },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#F4F8F6" },
  rowLabel: { fontSize: 13, color: "#062756", flex: 1 },
  rowVal: { fontSize: 13, fontWeight: "700", color: "#007A6E" },
  riskCard: { backgroundColor: "#FFFFFF", borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "#DCE7E1" },
  riskHeader: { backgroundColor: "#062756", paddingHorizontal: 16, paddingVertical: 12 },
  riskHeaderTitle: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  riskHeaderSub: { color: "#CBE6DC", fontSize: 11 },
  saveBtn: { backgroundColor: "#007A6E", borderRadius: 12, paddingVertical: 15, alignItems: "center" },
  saveText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
