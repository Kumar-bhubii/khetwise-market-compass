import { queryOptions } from "@tanstack/react-query";
import { getMandiPrices, getMarketAnalysis } from "./mandi.functions";

export interface MandiSearch {
  state: string;
  district: string;
  q: string;
  sort: "price-desc" | "price-asc" | "market";
  page: number;
}

export const mandiQueryOptions = (search: MandiSearch) =>
  queryOptions({
    queryKey: ["mandi", search.state, search.district, search.q, search.sort, search.page],
    queryFn: () => getMandiPrices({ data: search }),
    staleTime: 5 * 60 * 1000,
  });

export const marketAnalysisQueryOptions = (state: string) =>
  queryOptions({
    queryKey: ["market-analysis", state],
    queryFn: () => getMarketAnalysis({ data: { state } }),
    staleTime: 5 * 60 * 1000,
  });
