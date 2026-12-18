import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchWeather } from "./weather.server";
import { loadMarket } from "./market.server";
import { explainPredictions, predictCrops } from "@/lib/ml/predict.server";
import { MIN_ML_PROBABILITY, rankCrops, type CropProfiles } from "./engine";
import { DEFAULT_WEIGHTS } from "./scoring";
import { recommendationInputSchema, weatherQuerySchema } from "./validation";
import { msg, type Features, type Msg, type RecommendationResult } from "./types";

export const getWeather = createServerFn({ method: "POST" })
  .inputValidator((d) => weatherQuerySchema.parse(d))
  .handler(async ({ data }) => fetchWeather(data));

export const getMarket = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ state: z.string().trim().max(60) }).parse(d))
  .handler(async ({ data }) => {
    const market = await loadMarket(data.state);
    // The overview table needs only the best few markets per crop.
    return { ...market, crops: market.crops.map((c) => ({ ...c, mandis: c.mandis.slice(0, 3) })) };
  });

export const runRecommendation = createServerFn({ method: "POST" })
  .inputValidator((d) => recommendationInputSchema.parse(d))
  .handler(async ({ data }): Promise<RecommendationResult> => {
    const features: Features = {
      N: data.soil.N,
      P: data.soil.P,
      K: data.soil.K,
      temperature: data.climate.temperature,
      humidity: data.climate.humidity,
      ph: data.soil.ph,
      rainfall: data.climate.rainfall,
    };
    const [outcome, market, weatherResult, profilesMod] = await Promise.all([
      predictCrops(features),
      loadMarket(data.location.state),
      fetchWeather(data.location),
      import("@/lib/ml/crop-profiles.json"),
    ]);
    const profiles = profilesMod.default as unknown as CropProfiles;
    const weather = weatherResult.ok ? weatherResult : null;
    const candidates = outcome.predictions.filter((p) => p.probability >= MIN_ML_PROBABILITY).map((p) => p.crop);
    const contributions = await explainPredictions(features, candidates);
    const crops = rankCrops({
      input: data,
      features,
      predictions: outcome.predictions,
      profiles,
      market: market.crops,
      weather,
      contributions,
      month: new Date().getUTCMonth() + 1,
    });

    // Say plainly what could not be loaded and how the ranking was built without it.
    const notices: Msg[] = [];
    if (!weather) notices.push(msg("notice.noWeather"));
    else if (!weather.climate) notices.push(msg("notice.noClimate"));
    if (market.crops.length === 0) notices.push(msg("notice.noMarket"));
    else if (market.liveStatus === "not-configured") notices.push(msg("notice.sampleMarket"));
    else if (market.liveStatus === "unavailable") notices.push(msg("notice.liveDown"));
    if (crops.some((c) => c.market === null) && market.crops.length > 0) notices.push(msg("notice.someNoPrice"));
    if (market.liveStatus === "live" && crops.some((c) => c.market?.source === "sample")) notices.push(msg("notice.someSample"));
    if (crops.some((c) => c.market?.liveScope === "india") && data.location.state) notices.push(msg("notice.indiaPrice", { state: `@state.${data.location.state}` }));

    return {
      version: 2,
      generatedAt: new Date().toISOString(),
      input: data,
      inference: { source: outcome.source, mode: outcome.mode },
      marketStatus: market.crops.length === 0 ? "none" : market.liveStatus,
      weights: DEFAULT_WEIGHTS,
      weather,
      notices,
      crops,
    };
  });
