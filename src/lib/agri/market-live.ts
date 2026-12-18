/** Pure helpers for the live mandi price feed (data.gov.in / AGMARKNET). */
import type { MandiQuote } from "./types";

/** Commodity names used by the data.gov.in daily mandi price dataset. */
export const COMMODITY: Record<string, string[]> = {
  rice: ["Rice", "Paddy(Dhan)(Common)"],
  maize: ["Maize"],
  chickpea: ["Bengal Gram(Gram)(Whole)"],
  pigeonpeas: ["Arhar (Tur/Red Gram)(Whole)"],
  mungbean: ["Green Gram (Moong)(Whole)"],
  blackgram: ["Black Gram (Urd Beans)(Whole)"],
  lentil: ["Lentil (Masur)(Whole)"],
  pomegranate: ["Pomegranate"],
  banana: ["Banana"],
  mango: ["Mango"],
  grapes: ["Grapes"],
  watermelon: ["Water Melon"],
  muskmelon: ["Karbuja(Musk Melon)"],
  apple: ["Apple"],
  orange: ["Orange"],
  papaya: ["Papaya"],
  coconut: ["Coconut"],
  cotton: ["Cotton"],
  jute: ["Jute"],
  coffee: ["Coffee"],
};

export interface LiveRow {
  state?: string;
  variety?: string;
  grade?: string;
  commodity?: string;
  district?: string;
  market?: string;
  modal_price?: string | number;
  min_price?: string | number;
  max_price?: string | number;
  arrival_date?: string;
}

export interface LivePrice {
  crop: string;
  /** Rs per quintal, mean of the modal prices the reporting markets posted */
  price: number;
  date: string | null;
  markets: number;
  /** Lowest and highest modal price among those markets */
  min: number;
  max: number;
  /** Best-paying market in each district */
  mandis: MandiQuote[];
}

/** How long fetched live prices are reused before asking the service again. */
export const LIVE_TTL_MS = 3 * 60 * 60 * 1000;
/** A failed refresh may fall back to prices up to this old. */
export const LIVE_STALE_MS = 24 * 60 * 60 * 1000;
const MAX_MANDIS = 80;

function positive(v: string | number | undefined): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** "18/12/2026" (the feed's format) to "2026-12-18"; null when it is not a date. */
export function isoDate(text: string | null | undefined): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((text ?? "").trim());
  if (!m) return null;
  return `${m[3]}-${(m[2] ?? "").padStart(2, "0")}-${(m[1] ?? "").padStart(2, "0")}`;
}

/** One price per crop: the mean modal price over every market that reported a positive price. */
export function summarizeLive(records: LiveRow[]): LivePrice[] {
  const out: LivePrice[] = [];
  for (const [crop, names] of Object.entries(COMMODITY)) {
    const prices: number[] = [];
    let date: string | null = null;
    const byDistrict = new Map<string, MandiQuote>();
    for (const r of records) {
      if (!r.commodity || !names.includes(r.commodity)) continue;
      const p = positive(r.modal_price);
      if (p === null) continue;
      prices.push(p);
      date = r.arrival_date ?? date;
      const district = (r.district ?? "").trim();
      const market = (r.market ?? "").trim();
      if (!district || !market) continue;
      const known = byDistrict.get(district.toLowerCase());
      if (!known || p > known.price) {
        byDistrict.set(district.toLowerCase(), { market, district, price: p, min: positive(r.min_price), max: positive(r.max_price), date: r.arrival_date ?? null });
      }
    }
    if (prices.length > 0) {
      out.push({
        crop,
        price: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
        date,
        markets: prices.length,
        min: Math.round(Math.min(...prices)),
        max: Math.round(Math.max(...prices)),
        mandis: [...byDistrict.values()].sort((a, b) => b.price - a.price).slice(0, MAX_MANDIS),
      });
    }
  }
  return out;
}

export function cacheAge(fetchedAt: string, now: number): number {
  const t = Date.parse(fetchedAt);
  return Number.isFinite(t) ? now - t : Number.POSITIVE_INFINITY;
}

/** One mandi's price report for one commodity, exactly as the feed gave it. */
export interface MandiRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  /** ISO date (yyyy-mm-dd) */
  arrivalDate: string;
  /** Rs per quintal */
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number;
}

/**
 * A feed row becomes a record only when it names its state, district, market and commodity,
 * carries a real date and a positive modal price. Anything else is dropped, never filled in.
 */
export function parseMandiRow(r: LiveRow): MandiRecord | null {
  const state = (r.state ?? "").trim();
  const district = (r.district ?? "").trim();
  const market = (r.market ?? "").trim();
  const commodity = (r.commodity ?? "").trim();
  const arrivalDate = isoDate(r.arrival_date);
  const modalPrice = positive(r.modal_price);
  if (!state || !district || !market || !commodity || !arrivalDate || modalPrice === null) return null;
  return {
    state,
    district,
    market,
    commodity,
    variety: (r.variety ?? "").trim(),
    grade: (r.grade ?? "").trim(),
    arrivalDate,
    minPrice: positive(r.min_price),
    maxPrice: positive(r.max_price),
    modalPrice,
  };
}

export type FeedStatus = "live" | "cached" | "unavailable";

/**
 * LIVE: records retrieved from data.gov.in within LIVE_TTL_MS. CACHED: an earlier retrieval is
 * shown because a newer one could not be made. UNAVAILABLE: there are no records to show.
 */
export function feedStatus(fetchedAt: string | null, now: number, hasRecords: boolean): FeedStatus {
  if (!hasRecords || !fetchedAt) return "unavailable";
  return cacheAge(fetchedAt, now) < LIVE_TTL_MS ? "live" : "cached";
}
