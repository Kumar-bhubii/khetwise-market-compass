import { CROPS } from "./crops";
import { COST_KEYS, type Costs, type FinanceDefaults, type MarketCrop } from "./types";

export const ACRES_PER_HECTARE = 2.471;

/**
 * Starting cost of cultivation in Rs per acre. These are assumptions for a typical season, not
 * sourced regional figures; the calculator labels them as such and lets the farmer change them.
 * Order: seed, fertilizer, irrigation, labour, protection, transport, other.
 */
const COST_TABLE: Record<string, [number, number, number, number, number, number, number]> = {
  rice: [1500, 4500, 3000, 9000, 2000, 1500, 2500],
  maize: [2500, 4000, 2000, 6000, 1500, 1500, 2000],
  chickpea: [3000, 2000, 1200, 5000, 1500, 800, 1500],
  kidneybeans: [5000, 2500, 1500, 6000, 1500, 800, 1700],
  pigeonpeas: [1200, 2000, 1000, 6000, 2500, 800, 1500],
  mothbeans: [800, 800, 300, 3500, 500, 500, 1000],
  mungbean: [1500, 1200, 800, 4500, 1200, 600, 1200],
  blackgram: [1500, 1200, 800, 4500, 1200, 600, 1200],
  lentil: [2000, 1500, 800, 4500, 1000, 700, 1500],
  pomegranate: [4000, 15000, 10000, 25000, 15000, 8000, 8000],
  banana: [20000, 25000, 15000, 30000, 8000, 12000, 10000],
  mango: [2000, 8000, 5000, 15000, 6000, 6000, 5000],
  grapes: [5000, 35000, 20000, 60000, 35000, 12000, 20000],
  watermelon: [6000, 8000, 5000, 12000, 5000, 6000, 4000],
  muskmelon: [6000, 7000, 5000, 11000, 5000, 5000, 4000],
  apple: [3000, 15000, 5000, 35000, 20000, 15000, 10000],
  orange: [3000, 12000, 8000, 20000, 8000, 8000, 6000],
  papaya: [8000, 18000, 10000, 25000, 6000, 10000, 8000],
  coconut: [2000, 8000, 6000, 15000, 3000, 5000, 4000],
  cotton: [2500, 5000, 2500, 12000, 5000, 1500, 2500],
  jute: [1000, 3000, 1500, 14000, 800, 1500, 2000],
  coffee: [2000, 10000, 4000, 30000, 5000, 3000, 6000],
};
const FALLBACK: [number, number, number, number, number, number, number] = [2000, 3000, 2000, 6000, 1500, 1000, 2000];

export function defaultCosts(crop: string): Costs {
  const row = COST_TABLE[crop] ?? FALLBACK;
  const out = {} as Costs;
  COST_KEYS.forEach((key, i) => {
    out[key] = row[i] ?? 0;
  });
  return out;
}

export function financeDefaults(crop: string, market: MarketCrop | null): FinanceDefaults {
  const info = CROPS[crop];
  return {
    yieldPerAcre: info ? Math.round((info.yieldQ / ACRES_PER_HECTARE) * 10) / 10 : 0,
    price: market ? market.price : null,
    priceSource: market ? market.source : null,
    costs: defaultCosts(crop),
    perennial: info ? info.windows.length === 0 : false,
  };
}

/** Yield and price multipliers; assumptions shown beside the calculator. */
export const SCENARIOS = {
  conservative: { yield: 0.8, price: 0.85 },
  expected: { yield: 1, price: 1 },
  best: { yield: 1.15, price: 1.1 },
} as const;
export type ScenarioKey = keyof typeof SCENARIOS;

export function totalCost(costs: Costs): number {
  return COST_KEYS.reduce((sum, key) => sum + Math.max(0, costs[key]), 0);
}

export interface FinanceResult {
  /** Quintals per acre in this scenario */
  yieldPerAcre: number;
  price: number;
  /** Rs per acre */
  revenue: number;
  cost: number;
  /** revenue - cost */
  netProfit: number;
  /** Selling price at which revenue equals cost; null when there is no yield */
  breakEven: number | null;
  /** netProfit / cost */
  roi: number | null;
}

/** Net profit = estimated gross revenue - total estimated cultivation cost, all per acre. */
export function computeFinance(yieldPerAcre: number, price: number, costs: Costs, scenario: ScenarioKey = "expected"): FinanceResult {
  const s = SCENARIOS[scenario];
  const y = Math.max(0, yieldPerAcre) * s.yield;
  const p = Math.max(0, price) * s.price;
  const revenue = Math.round(y * p);
  const cost = Math.round(totalCost(costs));
  return {
    yieldPerAcre: Math.round(y * 10) / 10,
    price: Math.round(p),
    revenue,
    cost,
    netProfit: revenue - cost,
    breakEven: y > 0 ? Math.round(cost / y) : null,
    roi: cost > 0 ? (revenue - cost) / cost : null,
  };
}

/** 0-100: 50 at break-even, 100 when profit equals the money spent, 0 when the whole cost is lost. */
export function profitScore(f: FinanceDefaults): number | null {
  if (f.price === null || f.yieldPerAcre <= 0) return null;
  const r = computeFinance(f.yieldPerAcre, f.price, f.costs);
  if (r.roi === null) return null;
  return Math.round(Math.min(100, Math.max(0, 50 + r.roi * 50)));
}
