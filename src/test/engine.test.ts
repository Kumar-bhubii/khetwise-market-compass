import { describe, expect, it } from "vitest";
import { FEATURE_KEYS } from "@/lib/agri/types";
import { predictProba, type Forest } from "@/lib/ml/forest";
import forestJson from "@/lib/ml/forest.json";
import fixture from "./forest-fixture.json";
import { analyzeSoil, featureFit, phClass } from "@/lib/agri/engine";
import { recommendationInputSchema } from "@/lib/agri/validation";

const forest = forestJson as unknown as Forest;

describe("built-in Random Forest", () => {
  it("gives the same probabilities as the Python model", () => {
    const rows = fixture as unknown as { x: number[]; p: number[] }[];
    expect(rows.length).toBeGreaterThan(0);
    expect(forest.features).toEqual([...FEATURE_KEYS]);
    for (const row of rows) {
      const probs = predictProba(forest, row.x);
      row.p.forEach((expected, i) => expect(probs[i]).toBeCloseTo(expected, 4));
    }
  });
});

describe("ranking rules", () => {
  const profile = { min: 10, p10: 20, mean: 30, p90: 40, max: 50 };
  it("scores a value 100 inside the usual range and 60 at the observed edge", () => {
    expect(featureFit(30, profile)).toBe(100);
    expect(featureFit(10, profile)).toBe(60);
    expect(featureFit(50, profile)).toBe(60);
    expect(featureFit(90, profile)).toBe(0);
  });
});

describe("soil rules", () => {
  it("classifies pH", () => {
    expect(phClass(5).label).toBe("Strongly acidic");
    expect(phClass(7).label).toBe("Neutral");
    expect(phClass(8).label).toBe("Alkaline");
  });
  it("warns about low nutrients", () => {
    const a = analyzeSoil({ N: 5, P: 50, K: 30, ph: 6.8, moisture: null });
    expect(a.nutrients[0]?.level).toBe("low");
    expect(a.warnings).toHaveLength(1);
    expect(a.overall).toBe("Needs attention");
  });
});

describe("input validation", () => {
  const valid = {
    location: { farmName: "", state: "Punjab", district: "Ludhiana", village: "", latitude: null, longitude: null },
    soil: { N: 90, P: 42, K: 43, ph: 6.5, soilType: "Alluvial", moisture: null, soilTemperature: null },
    climate: { temperature: 21, humidity: 82, rainfall: 200, source: "manual" as const },
  };
  it("accepts complete values", () => {
    expect(recommendationInputSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects a pH above 14 and a missing district", () => {
    expect(recommendationInputSchema.safeParse({ ...valid, soil: { ...valid.soil, ph: 15 } }).success).toBe(false);
    expect(recommendationInputSchema.safeParse({ ...valid, location: { ...valid.location, district: "" } }).success).toBe(false);
  });
});

describe("live mandi prices", () => {
  it("averages the modal price over the markets that reported and ignores other crops and bad prices", async () => {
    const { summarizeLive } = await import("@/lib/agri/market-live");
    const prices = summarizeLive([
      { commodity: "Rice", modal_price: "3000", arrival_date: "18/12/2026" },
      { commodity: "Paddy(Dhan)(Common)", modal_price: 2000, arrival_date: "18/12/2026" },
      { commodity: "Rice", modal_price: "0" },
      { commodity: "Tomato", modal_price: "900" },
    ]);
    expect(prices).toHaveLength(1);
    expect(prices[0]).toMatchObject({ crop: "rice", price: 2500, date: "18/12/2026", markets: 2, min: 2000, max: 3000 });
  });
});
