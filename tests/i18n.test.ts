import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acresToHectares, calculateLocalBudget, formatINR } from "../utils/format";
import { TRANSLATIONS } from "../i18n/translations";
import { rentalText, trackingErrorLabel } from "../i18n/rentalText";

describe("Mobile formatting and budget edge cases", () => {
  it("formats negative, zero and large Indian rupee amounts", () => {
    assert.equal(formatINR(0), "₹0");
    assert.equal(formatINR(-50), "₹0");
    assert.equal(formatINR(-200), "-₹2");
    assert.equal(formatINR(123456789), "₹12,34,568");
    assert.equal(formatINR(30000), "₹300");
  });

  it("converts acres to hectares with four decimals", () => {
    assert.equal(acresToHectares(2), 0.8094);
    assert.equal(acresToHectares(1), 0.4047);
  });

  it("computes loss, zero-harvest and actual/projected budgets", () => {
    const loss = calculateLocalBudget({
      areaAcres: 2,
      expectedSaleableQuintals: 16,
      expectedPricePerQuintalPaise: 160000,
      costLines: [{ id: "seed", category: "seed", label: "Seed", amountPaise: 3000000, active: true }],
    });
    assert.equal(loss.revenuePaise, 2560000);
    assert.equal(loss.netPaise, -440000);
    assert.equal(loss.isLoss, true);
    assert.equal(loss.breakEvenPerQuintalPaise, Math.ceil(3000000 / 16));
    assert.equal(loss.breakEvenQuintals, Number((3000000 / 160000).toFixed(2)));

    const zeroHarvest = calculateLocalBudget({
      areaAcres: 2,
      expectedSaleableQuintals: 0,
      expectedPricePerQuintalPaise: 0,
      costLines: [{ id: "off", category: "other", label: "Off", amountPaise: 999, active: false }],
    });
    assert.equal(zeroHarvest.revenuePaise, 0);
    assert.equal(zeroHarvest.totalCostPaise, 0);
    assert.equal(zeroHarvest.breakEvenPerQuintalPaise, null);
    assert.equal(zeroHarvest.breakEvenQuintals, null);
    assert.equal(zeroHarvest.isLoss, false);
  });
});

describe("Mobile translations and rental text", () => {
  it("has complete, non-empty translation packs for all locales", () => {
    const locales = ["en-IN", "hi-IN", "mr-IN"] as const;
    const shape = (value: unknown): string[] =>
      typeof value === "string"
        ? ["string"]
        : Object.keys(value as Record<string, unknown>).sort().map((k) => `${k}:${shape((value as Record<string, unknown>)[k]).join("|")}`);
    const enShape = shape(TRANSLATIONS["en-IN"]);
    for (const locale of locales) {
      assert.deepEqual(shape(TRANSLATIONS[locale]), enShape);
      assert.equal(TRANSLATIONS[locale].onboarding.slides.length, 3);
      assert.equal(TRANSLATIONS[locale].tabs.home.length > 0, true);
      assert.equal(TRANSLATIONS[locale].moti.ruleBasedNote.length > 0, true);
    }
    assert.equal(TRANSLATIONS["en-IN"].appName, "FarmWise");
    assert.equal(TRANSLATIONS["hi-IN"].tabs.myFarm, "मेरा खेत");
    assert.equal(TRANSLATIONS["mr-IN"].tabs.myFarm, "माझे शेत");
  });

  it("maps rental labels per locale and falls back to English", () => {
    assert.equal(rentalText("en-IN")("requestBooking"), "Accept charges and send request");
    assert.equal(rentalText("hi-IN")("requestBooking"), "शुल्क स्वीकार कर अनुरोध भेजें");
    assert.equal(rentalText("mr-IN")("requestBooking"), "शुल्क स्वीकारून विनंती पाठवा");
    assert.equal(rentalText(null)("requestBooking"), "Accept charges and send request");
    assert.equal(rentalText("unknown")("daily"), "per day");
    assert.equal(rentalText("en-IN")("tracking"), "Track equipment");
  });

  it("maps tracking error codes to localized label keys", () => {
    assert.equal(trackingErrorLabel("FARM_PIN_REQUIRED"), "pinHelp");
    assert.equal(trackingErrorLabel("GPS_INVALID"), "invalidGps");
    assert.equal(trackingErrorLabel("TRACKING_CODE_INVALID"), "invalidCode");
    assert.equal(trackingErrorLabel("TRACKING_CODE_REQUIRED"), "invalidCode");
    assert.equal(trackingErrorLabel("TRACKING_SCHEDULE"), "invalidSchedule");
    assert.equal(trackingErrorLabel("TRACKING_FORBIDDEN"), "restricted");
    assert.equal(trackingErrorLabel("TRACKING_STOPPED"), "restricted");
    assert.equal(trackingErrorLabel("TRACKING_STATE"), "restricted");
    assert.equal(trackingErrorLabel("NOT_FOUND"), "restricted");
    assert.equal(trackingErrorLabel("UNKNOWN_CODE"), "failed");
  });
});
