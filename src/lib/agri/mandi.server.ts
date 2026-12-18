import { feedStatus, type FeedStatus } from "./market-live";
import { loadLive } from "./market.server";

export const MANDI_PAGE_SIZE = 25;
export const MANDI_SORTS = ["price-desc", "price-asc", "market"] as const;
export type MandiSort = (typeof MANDI_SORTS)[number];

export interface MandiQuery {
  state: string;
  district: string;
  q: string;
  sort: MandiSort;
  page: number;
}

export interface MandiRow {
  commodity: string;
  variety: string;
  state: string;
  district: string;
  market: string;
  /** ISO date */
  arrivalDate: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number;
}

export interface MandiSummary {
  records: number;
  markets: number;
  commodities: number;
  min: number | null;
  max: number | null;
  avg: number | null;
}

export interface MandiResult {
  status: FeedStatus;
  /** Why nothing newer could be shown; null when the records are live */
  reason: "no-key" | "unreachable" | null;
  /** When the records were last retrieved from data.gov.in */
  fetchedAt: string | null;
  /** The market day shown */
  day: string | null;
  rows: MandiRow[];
  page: number;
  pageSize: number;
  summary: MandiSummary;
  states: string[];
  districts: string[];
  commodities: string[];
}

const EMPTY_SUMMARY: MandiSummary = { records: 0, markets: 0, commodities: 0, min: null, max: null, avg: null };

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}
function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

/**
 * Mandi price reports for the latest market day held in the database. The all-India feed is
 * refreshed first when the stored copy is older than the reuse window; when that fails, the
 * stored records are returned and marked as cached. Nothing here is ever sample data.
 */
export async function loadMandiRecords(query: MandiQuery): Promise<MandiResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const key = process.env["MARKET_API_KEY"];
  let reason: MandiResult["reason"] = key ? null : "no-key";
  if (key) {
    try {
      // Summaries stored before individual reports were kept leave the table empty: fetch again then.
      const { data: any } = await supabaseAdmin.from("mandi_records").select("arrival_date").limit(1);
      await loadLive(key, "", !any || any.length === 0);
    } catch (e) {
      console.error("[mandi] refresh failed", e);
      reason = "unreachable";
    }
  }

  const { data: cache } = await supabaseAdmin.from("market_live_cache").select("fetched_at").eq("state", "ALL").maybeSingle();
  const fetchedAt = cache?.fetched_at ?? null;

  let latest = supabaseAdmin.from("mandi_records").select("arrival_date").order("arrival_date", { ascending: false }).limit(1);
  if (query.state) latest = latest.eq("state", query.state);
  const { data: latestRows, error: latestError } = await latest;
  if (latestError) throw new Error(latestError.message);
  const day = latestRows[0]?.arrival_date ?? null;
  const base = { fetchedAt, page: query.page, pageSize: MANDI_PAGE_SIZE };
  if (!day) {
    return { ...base, fetchedAt: null, status: "unavailable", reason: reason ?? "unreachable", day: null, rows: [], summary: EMPTY_SUMMARY, states: [], districts: [], commodities: [] };
  }

  let rowsQuery = supabaseAdmin
    .from("mandi_records")
    .select("commodity, variety, state, district, market, arrival_date, min_price, max_price, modal_price")
    .eq("arrival_date", day);
  if (query.state) rowsQuery = rowsQuery.eq("state", query.state);
  if (query.district) rowsQuery = rowsQuery.eq("district", query.district);
  if (query.q) rowsQuery = rowsQuery.ilike("commodity", `%${query.q}%`);
  rowsQuery =
    query.sort === "market"
      ? rowsQuery.order("market").order("commodity").order("variety")
      : rowsQuery.order("modal_price", { ascending: query.sort === "price-asc" }).order("market").order("commodity").order("variety");
  const from = (query.page - 1) * MANDI_PAGE_SIZE;

  const [rowsResult, facetsResult] = await Promise.all([
    rowsQuery.order("district").order("state").order("grade").range(from, from + MANDI_PAGE_SIZE - 1),
    supabaseAdmin.rpc("mandi_facets", { p_day: day, p_state: query.state, p_district: query.district, p_q: query.q }),
  ]);
  if (rowsResult.error) throw new Error(rowsResult.error.message);
  if (facetsResult.error) throw new Error(facetsResult.error.message);

  const facets = (facetsResult.data ?? {}) as Record<string, unknown>;
  const sum = (facets["summary"] ?? {}) as Record<string, unknown>;
  const status = feedStatus(fetchedAt, Date.now(), true);
  return {
    ...base,
    status,
    reason: status === "live" ? null : (reason ?? "unreachable"),
    day,
    rows: rowsResult.data.map((r) => ({
      commodity: r.commodity,
      variety: r.variety,
      state: r.state,
      district: r.district,
      market: r.market,
      arrivalDate: r.arrival_date,
      minPrice: num(r.min_price),
      maxPrice: num(r.max_price),
      modalPrice: Number(r.modal_price),
    })),
    summary: {
      records: num(sum["records"]) ?? 0,
      markets: num(sum["markets"]) ?? 0,
      commodities: num(sum["commodities"]) ?? 0,
      min: num(sum["min"]),
      max: num(sum["max"]),
      avg: num(sum["avg"]),
    },
    states: strings(facets["states"]),
    districts: strings(facets["districts"]),
    commodities: strings(facets["commodities"]),
  };
}
