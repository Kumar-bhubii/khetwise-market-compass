import { describe, expect, it } from "vitest";
import { feedStatus, LIVE_TTL_MS, parseMandiRow } from "@/lib/agri/market-live";

const row = {
  state: "West Bengal",
  district: "Nadia",
  market: "Kalyani",
  commodity: "Rice",
  variety: "Fine",
  grade: "FAQ",
  arrival_date: "18/12/2026",
  min_price: "3800",
  max_price: "4200",
  modal_price: "4000",
};

describe("mandi records", () => {
  it("keeps every field the feed reported", () => {
    expect(parseMandiRow(row)).toEqual({
      state: "West Bengal",
      district: "Nadia",
      market: "Kalyani",
      commodity: "Rice",
      variety: "Fine",
      grade: "FAQ",
      arrivalDate: "2026-12-18",
      minPrice: 3800,
      maxPrice: 4200,
      modalPrice: 4000,
    });
  });

  it("drops a report with no usable modal price, date or market instead of filling it in", () => {
    expect(parseMandiRow({ ...row, modal_price: "0" })).toBeNull();
    expect(parseMandiRow({ ...row, modal_price: "NR" })).toBeNull();
    expect(parseMandiRow({ ...row, arrival_date: "today" })).toBeNull();
    expect(parseMandiRow({ ...row, market: " " })).toBeNull();
  });

  it("leaves a missing minimum or maximum empty", () => {
    expect(parseMandiRow({ ...row, min_price: "", max_price: "0" })).toMatchObject({ minPrice: null, maxPrice: null, modalPrice: 4000 });
  });
});

describe("feed status", () => {
  const now = Date.parse("2026-12-18T12:00:00Z");
  const ago = (ms: number) => new Date(now - ms).toISOString();

  it("is LIVE only while the retrieval is inside the reuse window", () => {
    expect(feedStatus(ago(LIVE_TTL_MS - 1000), now, true)).toBe("live");
    expect(feedStatus(ago(LIVE_TTL_MS + 1000), now, true)).toBe("cached");
  });

  it("is UNAVAILABLE when there are no records, however recent the attempt", () => {
    expect(feedStatus(ago(1000), now, false)).toBe("unavailable");
    expect(feedStatus(null, now, true)).toBe("unavailable");
  });
});
