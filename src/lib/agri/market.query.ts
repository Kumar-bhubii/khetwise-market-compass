import { queryOptions } from "@tanstack/react-query";
import { getMarket } from "./recommend.functions";

/** Reference market prices for all crops, not filtered to one state. */
export const marketQueryOptions = queryOptions({
  queryKey: ["market", "all"],
  queryFn: () => getMarket({ data: { state: "" } }),
  staleTime: 5 * 60 * 1000,
});
