export const FEATURE_KEYS = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];
export type Features = Record<FeatureKey, number>;

export type DemandLevel = "high" | "medium" | "low";
export type MarketSource = "sample" | "live";
export type Risk = "low" | "moderate" | "high";

/**
 * A translatable sentence: `k` is a key in src/lib/i18n, `p` its values. A string value that
 * starts with "@" is itself a translation key (several can be joined with ","), so crop, month
 * and soil names follow the reader's language.
 */
export interface Msg {
  k: string;
  p?: Record<string, string | number>;
}
export function msg(k: string, p?: Record<string, string | number>): Msg {
  return p ? { k, p } : { k };
}

export interface LocationInput {
  farmName: string;
  state: string;
  district: string;
  village: string;
  latitude: number | null;
  longitude: number | null;
}

export interface SoilInput {
  N: number;
  P: number;
  K: number;
  ph: number;
  soilType: string;
  moisture: number | null;
  soilTemperature: number | null;
}

export interface ClimateInput {
  temperature: number;
  humidity: number;
  rainfall: number;
  /** "live" = fetched from the weather service, "manual" = typed by the farmer */
  source: "live" | "manual";
}

export interface RecommendationInput {
  location: LocationInput;
  soil: SoilInput;
  climate: ClimateInput;
}

// Weather ------------------------------------------------------------------

export interface WeatherDay {
  date: string;
  tMax: number | null;
  tMin: number | null;
  rain: number | null;
  code: number | null;
  /** Highest chance of rain that day, in percent (forecast days only) */
  rainProb?: number | null;
  sunrise?: string | null;
  sunset?: string | null;
}
export interface WeatherHour {
  /** The place's own clock time, e.g. "2026-12-18T15:00" */
  time: string;
  temp: number | null;
  rainProb: number | null;
  rain: number | null;
  code: number | null;
  isDay: boolean;
}
/** Fuller live readings; absent on results saved before they were collected. */
export interface WeatherDetail {
  feelsLike: number | null;
  /** Degrees the wind blows from, 0 = north */
  windDirection: number | null;
  gusts: number | null;
  cloudCover: number | null;
  isDay: boolean;
  rainProbToday: number | null;
  sunrise: string | null;
  sunset: string | null;
  hourly: WeatherHour[];
  /** When this app retrieved the reading (ISO, UTC) */
  fetchedAt: string;
  timezone: string | null;
}
/** Average of each calendar month over the last few years of recorded weather. */
export interface ClimateMonth {
  month: number;
  temp: number;
  rain: number;
}
export interface WeatherData {
  ok: true;
  place: string;
  latitude: number;
  longitude: number;
  elevation: number | null;
  observedAt: string;
  current: { temperature: number; humidity: number; precipitation: number; wind: number | null; code: number | null };
  /** Mean of daily max/min temperature over the last 30 days */
  avgTemperature30: number | null;
  /** Rainfall total of the last 90 days divided by 3 */
  monthlyRainfall: number | null;
  rainfall90: number | null;
  forecast: WeatherDay[];
  /** Twelve monthly averages from recorded weather, or null when the archive could not be read */
  climate: ClimateMonth[] | null;
  climateYears: number;
  detail?: WeatherDetail;
}
/** not-found = the place is unknown; unreachable = a service did not answer */
export type WeatherResult = WeatherData | { ok: false; error: string; reason: "not-found" | "unreachable" };

// Market -------------------------------------------------------------------

export interface PricePoint {
  /** ISO date (yyyy-mm-dd) */
  date: string;
  price: number;
}
export interface MandiQuote {
  market: string;
  district: string;
  /** Rs per quintal (modal price) */
  price: number;
  min: number | null;
  max: number | null;
  date: string | null;
}

export interface MarketCrop {
  crop: string;
  /** Rs per quintal */
  price: number;
  /** From the sample series; never from the live feed */
  demand: DemandLevel | null;
  /** % change over the stored sample months; null when no history */
  trendPct: number | null;
  /** Sample monthly series */
  history: { month: string; price: number }[];
  source: MarketSource;
  /** Latest sample price, kept as the reference when a live price is used */
  referencePrice: number;
  liveDate: string | null;
  liveMarkets: number | null;
  /** Whether the live price is from the farmer's state or the all-India average */
  liveScope: "state" | "india" | null;
  /** Lowest and highest modal price among the markets that reported today */
  liveMin: number | null;
  liveMax: number | null;
  /** Daily live averages this app has recorded so far (real mandi data) */
  liveHistory: PricePoint[];
  /** Best-paying market per district from today's live feed */
  mandis: MandiQuote[];
}

export interface MarketData {
  crops: MarketCrop[];
  liveStatus: "live" | "not-configured" | "unavailable";
  /** When the live prices were retrieved from data.gov.in; null when none are shown */
  liveFetchedAt: string | null;
  liveNote: string;
  error: string | null;
}

export interface PriceForecast {
  /** Rs per quintal expected one step ahead */
  price: number;
  low: number;
  high: number;
  basis: "live-history" | "sample";
  /** Number of points the line was fitted on */
  points: number;
  /** Step the forecast looks ahead */
  horizon: "30 days" | "1 month";
}

export interface MarketInsight {
  price: number;
  source: MarketSource;
  liveDate: string | null;
  liveMarkets: number | null;
  liveScope: "state" | "india" | null;
  demand: DemandLevel | null;
  trendPct: number | null;
  forecast: PriceForecast | null;
  bestMandi: MandiQuote | null;
  /** True when bestMandi is in the farmer's own district */
  bestMandiLocal: boolean;
  risk: Risk | null;
  riskReasons: Msg[];
  /** 0-100 from demand, trend and price stability; never from revenue */
  score: number | null;
  history: { month: string; price: number }[];
  liveHistory: PricePoint[];
}

// Layers -------------------------------------------------------------------

export interface GeoAssessment {
  /** 0-100, null when no regional information exists */
  score: number | null;
  parts: { pattern: number | null; temperature: number | null; water: number | null; elevation: number | null; soil: number | null };
  /** Months (1-12) of the best growing window found for this place */
  seasonMonths: number[];
  seasonTemp: number | null;
  seasonRain: number | null;
  elevation: number | null;
  advantages: Msg[];
  limitations: Msg[];
  summary: Msg;
  missing: Msg[];
}

export interface WeatherAssessment {
  score: number;
  tempScore: number;
  rainScore: number;
  drought: Risk;
  excessRain: Risk;
  heat: Risk;
  cold: Risk;
  /** mm the crop typically needs per month of growth */
  monthlyNeed: number;
  reasons: Msg[];
  advice: Msg;
  sowing: Msg;
}

export type NutrientStatus = "low" | "ok" | "high";
export interface SoilAssessment {
  /** 0-100 */
  score: number;
  verdict: "suitable" | "manageable" | "unsuitable";
  nutrients: { key: "N" | "P" | "K"; value: number; status: NutrientStatus; lo: number; hi: number }[];
  ph: { value: number; status: NutrientStatus; lo: number; hi: number };
  soilTypeMatch: boolean | null;
  improvements: Msg[];
  preparation: Msg[];
  water: Msg[];
}

export const COST_KEYS = ["seed", "fertilizer", "irrigation", "labour", "protection", "transport", "other"] as const;
export type CostKey = (typeof COST_KEYS)[number];
export type Costs = Record<CostKey, number>;

/** Starting values for the profit calculator; the farmer can change every one. */
export interface FinanceDefaults {
  /** Quintals per acre */
  yieldPerAcre: number;
  /** Rs per quintal; null when no price exists */
  price: number | null;
  priceSource: MarketSource | null;
  /** Rs per acre */
  costs: Costs;
  perennial: boolean;
}

export interface Contribution {
  feature: FeatureKey;
  value: number;
  /** Model vote for this crop with the farmer's value minus the vote with a typical value, in points */
  delta: number;
}

export const SCORE_KEYS = ["ml", "geo", "weather", "soil", "market", "profit"] as const;
export type ScoreKey = (typeof SCORE_KEYS)[number];
export type Scores = Record<ScoreKey, number | null>;
export type Weights = Record<ScoreKey, number>;

export interface CropResult {
  crop: string;
  /** Model class probability, 0-1 */
  mlProbability: number;
  scores: Scores;
  /** 0-100 with the default weights */
  finalScore: number;
  geo: GeoAssessment | null;
  weather: WeatherAssessment | null;
  soil: SoilAssessment;
  market: MarketInsight | null;
  finance: FinanceDefaults;
  contributions: Contribution[];
  benefits: Msg[];
  risks: Msg[];
  explanation: Msg[];
}

export interface RecommendationResult {
  version: 2;
  generatedAt: string;
  input: RecommendationInput;
  inference: { source: "ml-api" | "built-in"; mode: "remote" | "fallback" | "builtin" };
  marketStatus: MarketData["liveStatus"] | "none";
  weights: Weights;
  /** Live weather used for the risk layer; null when it could not be fetched */
  weather: WeatherData | null;
  /** What could not be loaded and how that changes the result */
  notices: Msg[];
  crops: CropResult[];
}
