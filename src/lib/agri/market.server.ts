import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { INDIAN_STATES } from "./crops";
import { cacheAge, isoDate, LIVE_STALE_MS, LIVE_TTL_MS, parseMandiRow, summarizeLive, type LivePrice, type LiveRow, type MandiRecord } from "./market-live";
import type { DemandLevel, MarketCrop, MarketData, PricePoint } from "./types";

const RESOURCE = "9ef84268-d588-465a-a308-a864a43d0070";
const PAGE = 2000;
const MAX_PAGES = 8;
const RECORD_DAYS = 30;
const CHUNK = 1000;

function isDemand(v: string): v is DemandLevel {
  return v === "high" || v === "medium" || v === "low";
}

async function loadSample(): Promise<MarketCrop[]> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("backend not configured");
  const client = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data, error } = await client
    .from("market_prices")
    .select("crop, month, price_per_quintal, demand_level")
    .eq("source", "sample")
    .order("crop")
    .order("month");
  if (error) throw new Error(error.message);
  const byCrop = new Map<string, typeof data>();
  for (const row of data) {
    const list = byCrop.get(row.crop) ?? [];
    list.push(row);
    byCrop.set(row.crop, list);
  }
  const out: MarketCrop[] = [];
  for (const [crop, rows] of byCrop) {
    const first = rows[0];
    const last = rows[rows.length - 1];
    if (!first || !last) continue;
    const price = Number(last.price_per_quintal);
    const start = Number(first.price_per_quintal);
    out.push({
      crop,
      price,
      demand: isDemand(last.demand_level) ? last.demand_level : null,
      trendPct: rows.length > 1 && start > 0 ? Math.round(((price - start) / start) * 1000) / 10 : null,
      history: rows.map((r) => ({ month: r.month, price: Number(r.price_per_quintal) })),
      source: "sample",
      referencePrice: price,
      liveDate: null,
      liveMarkets: null,
      liveScope: null,
      liveMin: null,
      liveMax: null,
      liveHistory: [],
      mandis: [],
    });
  }
  return out;
}

async function fetchPage(key: string, state: string, offset: number): Promise<{ records: LiveRow[]; total: number }> {
  const params = new URLSearchParams({ "api-key": key, format: "json", limit: String(PAGE), offset: String(offset) });
  if (state) params.set("filters[state.keyword]", state);
  const res = await fetch(`https://api.data.gov.in/resource/${RESOURCE}?${params.toString()}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`data.gov.in ${res.status}`);
  const body = (await res.json()) as { records?: LiveRow[]; total?: number | string };
  return { records: body.records ?? [], total: Number(body.total) || 0 };
}

/** Every market report of the day for one state, or all of India when state is empty. */
async function fetchLive(key: string, state: string): Promise<{ prices: LivePrice[]; records: MandiRecord[] }> {
  const first = await fetchPage(key, state, 0);
  const pages = Math.min(MAX_PAGES, Math.ceil(first.total / PAGE));
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => fetchPage(key, state, (i + 1) * PAGE)),
  );
  const rows = [first, ...rest].flatMap((p) => p.records);
  return { prices: summarizeLive(rows), records: rows.flatMap((r) => parseMandiRow(r) ?? []) };
}

/**
 * Stores every report as retrieved, so the Mandi Prices page reads real records from the
 * database. A report seen again on a later retrieval is updated, not duplicated.
 */
async function storeRecords(records: MandiRecord[], fetchedAt: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const unique = new Map<string, MandiRecord>();
  for (const r of records) unique.set([r.arrivalDate, r.state, r.district, r.market, r.commodity, r.variety, r.grade].join("|"), r);
  const rows = [...unique.values()].map((r) => ({
    arrival_date: r.arrivalDate,
    state: r.state,
    district: r.district,
    market: r.market,
    commodity: r.commodity,
    variety: r.variety,
    grade: r.grade,
    min_price: r.minPrice,
    max_price: r.maxPrice,
    modal_price: r.modalPrice,
    fetched_at: fetchedAt,
  }));
  const chunks = Array.from({ length: Math.ceil(rows.length / CHUNK) }, (_, i) => rows.slice(i * CHUNK, (i + 1) * CHUNK));
  const results = await Promise.all(chunks.map((chunk) => supabaseAdmin.from("mandi_records").upsert(chunk)));
  const failed = results.find((r) => r.error);
  if (failed?.error) console.error("[market] record write failed", failed.error.message);
  const cutoff = new Date(Date.now() - RECORD_DAYS * 86400000).toISOString().slice(0, 10);
  const { error } = await supabaseAdmin.from("mandi_records").delete().lt("arrival_date", cutoff);
  if (error) console.error("[market] old record cleanup failed", error.message);
}

function isLivePrice(v: unknown): v is LivePrice {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  return typeof r["crop"] === "string" && typeof r["price"] === "number" && typeof r["markets"] === "number";
}

/** Older cache rows were written before min, max and mandis existed. */
function normalize(v: LivePrice): LivePrice {
  return { ...v, min: typeof v.min === "number" ? v.min : v.price, max: typeof v.max === "number" ? v.max : v.price, mandis: Array.isArray(v.mandis) ? v.mandis : [] };
}

const HISTORY_DAYS = 120;

/**
 * Keeps one row per crop, state and market day, so real price history builds up from the live
 * feed. Sample prices are never written here.
 */
async function recordHistory(cacheKey: string, prices: LivePrice[]): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows = prices.flatMap((p) => {
    const day = isoDate(p.date);
    return day ? [{ crop: p.crop, state: cacheKey, day, price: p.price, min_price: p.min, max_price: p.max, markets: p.markets }] : [];
  });
  if (rows.length === 0) return;
  const { error } = await supabaseAdmin.from("market_price_history").upsert(rows, { onConflict: "crop,state,day" });
  if (error) console.error("[market] history write failed", error.message);
}

async function loadHistory(cacheKey: string): Promise<Map<string, PricePoint[]>> {
  const out = new Map<string, PricePoint[]>();
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - HISTORY_DAYS * 86400000).toISOString().slice(0, 10);
    const { data, error } = await supabaseAdmin
      .from("market_price_history")
      .select("crop, day, price")
      .eq("state", cacheKey)
      .gte("day", since)
      .order("day")
      .limit(HISTORY_DAYS * 25);
    if (error) throw new Error(error.message);
    for (const row of data) {
      const list = out.get(row.crop) ?? [];
      list.push({ date: row.day, price: Number(row.price) });
      out.set(row.crop, list);
    }
  } catch (e) {
    console.error("[market] history read failed", e);
  }
  return out;
}

/**
 * Live prices for a state, reused from the server-only cache table for LIVE_TTL_MS so a page
 * view does not call data.gov.in. A failed refresh falls back to prices up to a day old.
 */
export interface LiveLoad {
  prices: LivePrice[];
  /** When these prices were retrieved from data.gov.in */
  fetchedAt: string;
}

/** `force` asks data.gov.in even when the stored copy is still inside the reuse window. */
export async function loadLive(key: string, state: string, force = false): Promise<LiveLoad> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const cacheKey = state || "ALL";
  const now = Date.now();
  let cached: { prices: LivePrice[]; age: number; fetchedAt: string } | null = null;
  try {
    const { data } = await supabaseAdmin
      .from("market_live_cache")
      .select("fetched_at, prices")
      .eq("state", cacheKey)
      .maybeSingle();
    if (data && Array.isArray(data.prices)) {
      cached = { prices: (data.prices as unknown[]).filter(isLivePrice).map(normalize), age: cacheAge(data.fetched_at, now), fetchedAt: data.fetched_at };
    }
  } catch (e) {
    console.error("[market] live cache read failed", e);
  }
  if (!force && cached && cached.age < LIVE_TTL_MS) return { prices: cached.prices, fetchedAt: cached.fetchedAt };
  try {
    const { prices, records } = await fetchLive(key, state);
    const fetchedAt = new Date(now).toISOString();
    const { error } = await supabaseAdmin.from("market_live_cache").upsert({
      state: cacheKey,
      fetched_at: fetchedAt,
      prices: prices as unknown as NonNullable<Json>,
    });
    if (error) console.error("[market] live cache write failed", error.message);
    await Promise.all([recordHistory(cacheKey, prices), storeRecords(records, fetchedAt)]);
    return { prices, fetchedAt };
  } catch (e) {
    if (cached && cached.age < LIVE_STALE_MS && cached.prices.length > 0) {
      console.error("[market] live refresh failed, using earlier prices", e);
      return { prices: cached.prices, fetchedAt: cached.fetchedAt };
    }
    throw e;
  }
}

/**
 * Sample reference prices come from the database and are always labelled as samples.
 * When MARKET_API_KEY is set, today's mandi prices from data.gov.in replace the sample
 * price of each crop they cover; demand and trend still come from the sample series.
 * The live feed carries prices only, not arrival quantities, so it is never used as demand.
 */
export async function loadMarket(requestedState: string): Promise<MarketData> {
  // Only real state names reach the live service and its cache; anything else means all of India.
  const state = (INDIAN_STATES as readonly string[]).includes(requestedState) ? requestedState : "";
  let crops: MarketCrop[] = [];
  let error: string | null = null;
  try {
    crops = await loadSample();
  } catch (e) {
    console.error("[market] sample prices failed", e);
    error = "Market data could not be loaded.";
  }
  const key = process.env["MARKET_API_KEY"];
  if (!key) {
    return {
      crops,
      liveStatus: "not-configured",
      liveFetchedAt: null,
      liveNote: "Sample data, not live mandi prices. Live prices appear once a data.gov.in API key is added.",
      error,
    };
  }
  try {
    // A state's markets rarely report every crop on one day; the all-India average fills the gaps
    // and is labelled as such. Its markets are not offered as "nearby".
    const [own, history, national, nationalHistory] = await Promise.all([
      loadLive(key, state),
      loadHistory(state || "ALL"),
      state ? loadLive(key, "").then((l) => l.prices).catch(() => [] as LivePrice[]) : Promise.resolve([] as LivePrice[]),
      state ? loadHistory("ALL") : Promise.resolve(new Map<string, PricePoint[]>()),
    ]);
    const list = own.prices;
    const live = new Map(list.map((l) => [l.crop, l]));
    const india = new Map(national.map((l) => [l.crop, l]));
    for (const crop of india.keys()) if (!live.has(crop)) live.set(crop, { ...(india.get(crop) as LivePrice), mandis: [] });
    if (live.size === 0) {
      return { crops, liveStatus: "unavailable", liveFetchedAt: null, liveNote: "The live mandi service returned no prices for these crops today, so sample data is shown.", error };
    }
    const merged = crops.map((c) => {
      const l = live.get(c.crop);
      const local = !state || list.some((x) => x.crop === c.crop);
      const liveHistory = (local ? history : nationalHistory).get(c.crop) ?? [];
      return l
        ? { ...c, price: l.price, source: "live" as const, liveDate: l.date, liveMarkets: l.markets, liveScope: local && state ? ("state" as const) : ("india" as const), liveMin: l.min, liveMax: l.max, liveHistory, mandis: l.mandis }
        : { ...c, liveHistory };
    });
    return {
      crops: merged,
      liveStatus: "live",
      liveFetchedAt: own.fetchedAt,
      liveNote: `Live mandi prices from data.gov.in (AGMARKNET)${state ? ` for ${state}` : " across India"} are used for ${live.size} crops; the rest use sample data.`,
      error,
    };
  } catch (e) {
    console.error("[market] live prices failed", e);
    return { crops, liveStatus: "unavailable", liveFetchedAt: null, liveNote: "The live mandi service could not be reached, so sample data is shown.", error };
  }
}
