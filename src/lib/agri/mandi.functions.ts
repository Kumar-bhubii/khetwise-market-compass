import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { loadMandiRecords, MANDI_SORTS } from "./mandi.server";
import { loadMarket } from "./market.server";
import { feedStatus } from "./market-live";

// Only characters that occur in feed names reach the database filter.
const name = (max: number) => z.string().max(max).transform((v) => v.replace(/[^\p{L}\p{N} ()./&,'-]/gu, "").trim());

const mandiQuerySchema = z.object({
  state: name(60),
  district: name(60),
  q: name(60),
  sort: z.enum(MANDI_SORTS),
  page: z.number().int().min(1).max(2000),
});

export const getMandiPrices = createServerFn({ method: "GET" })
  .inputValidator((d) => mandiQuerySchema.parse(d))
  .handler(async ({ data }) => loadMandiRecords(data));

/**
 * The crops this app covers that have a live mandi price for the chosen state (or all of India),
 * with the markets behind each price. Crops without a live price are left out, never filled in
 * with sample figures.
 */
export const getMarketAnalysis = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ state: z.string().trim().max(60) }).parse(d))
  .handler(async ({ data }) => {
    const market = await loadMarket(data.state);
    const crops = market.crops
      .filter((c) => c.source === "live")
      .map((c) => ({
        crop: c.crop,
        price: c.price,
        liveDate: c.liveDate,
        liveMarkets: c.liveMarkets,
        liveScope: c.liveScope,
        liveMin: c.liveMin,
        liveMax: c.liveMax,
        liveHistory: c.liveHistory,
        mandis: c.mandis.slice(0, 8),
      }));
    return {
      status: feedStatus(market.liveFetchedAt, Date.now(), crops.length > 0),
      configured: market.liveStatus !== "not-configured",
      fetchedAt: market.liveFetchedAt,
      crops,
    };
  });
