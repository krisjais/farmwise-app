import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateLocalBudget, formatINR } from "../utils/format";

describe("FarmWise Mobile Budget & Formatting", () => {
  it("formats INR cleanly and computes break-even yield and actual vs projected costs", () => {
    assert.equal(formatINR(3020000), "₹30,200");
    const res = calculateLocalBudget({
      areaAcres: 2,
      expectedSaleableQuintals: 20,
      expectedPricePerQuintalPaise: 200000,
      costLines: [
        { id: "seed", category: "seed", label: "Seed", amountPaise: 500000, active: true },
        { id: "rent", category: "equipment_rental", label: "Pipe Rental", amountPaise: 30000, active: true, isActual: true },
      ],
    });
    assert.equal(res.actualCostPaise, 30000);
    assert.equal(res.projectedCostPaise, 500000);
    assert.equal(res.breakEvenQuintals, 2.65);
    assert.equal(res.breakEvenPerQuintalPaise, 26500);
  });
});
