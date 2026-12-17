import type { CostLine } from "@/types/api";

export function formatINR(paise: number): string {
  const rupees = Math.round(paise / 100);
  const sign = rupees < 0 ? "-" : "";
  return `${sign}₹${Math.abs(rupees).toLocaleString("en-IN")}`;
}

export function acresToHectares(acres: number): number {
  return Number((acres * 0.404686).toFixed(4));
}

export function calculateLocalBudget(params: {
  areaAcres: number;
  expectedSaleableQuintals: number;
  expectedPricePerQuintalPaise: number;
  costLines: CostLine[];
}) {
  const active = params.costLines.filter((l) => l.active);
  const totalCostPaise = active.reduce((s, l) => s + l.amountPaise, 0);
  const actualCostPaise = active
    .filter((l) => Boolean(l.isActual) || l.category === "equipment_rental")
    .reduce((s, l) => s + l.amountPaise, 0);
  const projectedCostPaise = totalCostPaise - actualCostPaise;
  const revenuePaise = Math.round(params.expectedSaleableQuintals * params.expectedPricePerQuintalPaise);
  const netPaise = revenuePaise - totalCostPaise;
  const breakEvenPerQuintalPaise =
    params.expectedSaleableQuintals > 0
      ? Math.ceil(totalCostPaise / params.expectedSaleableQuintals)
      : null;
  const breakEvenQuintals =
    params.expectedPricePerQuintalPaise > 0
      ? Number((totalCostPaise / params.expectedPricePerQuintalPaise).toFixed(2))
      : null;

  return {
    revenuePaise,
    totalCostPaise,
    actualCostPaise,
    projectedCostPaise,
    netPaise,
    isLoss: netPaise < 0,
    breakEvenPerQuintalPaise,
    breakEvenQuintals,
  };
}
