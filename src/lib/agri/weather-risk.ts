import type { CropInfo } from "./crops";
import { rangeFit } from "./scoring";
import { msg, type Msg, type Risk, type WeatherAssessment, type WeatherData } from "./types";

const RISK_POINTS: Record<Risk, number> = { low: 100, moderate: 60, high: 15 };
const lower = (r: Risk): Risk => (r === "high" ? "moderate" : "low");
const nums = (values: (number | null)[]) => values.filter((v): v is number => typeof v === "number");

/** Months the crop is in the ground, used to spread its water need per month. */
export function growMonths(info: CropInfo): number {
  return info.windows[0]?.[1] ?? 12;
}

/**
 * Short-term weather layer. It reads only real observations: the current reading, the 7-day
 * forecast and the rain of the last 90 days. It says nothing about the whole season; the
 * regional layer covers long-term climate.
 */
export function assessWeather(crop: string, info: CropInfo, w: WeatherData, month: number): WeatherAssessment {
  const cropKey = `@crop.${crop}`;
  const maxes = nums(w.forecast.map((d) => d.tMax));
  const mins = nums(w.forecast.map((d) => d.tMin));
  const rains = nums(w.forecast.map((d) => d.rain));
  const fcMax = maxes.length ? Math.max(...maxes) : w.current.temperature;
  const fcMin = mins.length ? Math.min(...mins) : w.current.temperature;
  const fcMean = maxes.length && mins.length ? (maxes.reduce((a, b) => a + b, 0) / maxes.length + mins.reduce((a, b) => a + b, 0) / mins.length) / 2 : w.current.temperature;
  const fcRain = rains.reduce((a, b) => a + b, 0);
  const fcDayRain = rains.length ? Math.max(...rains) : 0;
  const recentTemp = w.avgTemperature30 ?? w.current.temperature;
  const monthlyNeed = Math.round(info.waterMm[0] / growMonths(info));
  const reasons: Msg[] = [];

  const tempScore = rangeFit((recentTemp + fcMean) / 2, info.temp);
  let rainScore = 50;
  let drought: Risk = "low";
  if (w.monthlyRainfall === null) {
    reasons.push(msg("wx.noRecentRain"));
  } else {
    const ratio = w.monthlyRainfall / Math.max(monthlyNeed, 1);
    rainScore = ratio >= 1 ? (ratio > 3 && !info.wetTolerant ? 70 : 100) : Math.round(30 + 70 * ratio);
    if (ratio < 0.4) drought = fcRain >= monthlyNeed / 4 ? "moderate" : "high";
    else if (ratio < 0.8) drought = "moderate";
    if (drought !== "low") reasons.push(msg("wx.drought", { crop: cropKey, rain: Math.round(w.monthlyRainfall), need: monthlyNeed, forecast: Math.round(fcRain) }));
  }

  let excessRain: Risk = fcRain > 150 || fcDayRain > 75 ? "high" : fcRain > 75 || fcDayRain > 40 ? "moderate" : "low";
  if (info.wetTolerant) excessRain = lower(excessRain);
  if (excessRain !== "low") reasons.push(msg("wx.excess", { crop: cropKey, forecast: Math.round(fcRain), day: Math.round(fcDayRain) }));

  const heat: Risk = fcMax >= info.temp[3] ? "high" : fcMax >= info.temp[2] + 3 ? "moderate" : "low";
  if (heat !== "low") reasons.push(msg("wx.heat", { crop: cropKey, max: Math.round(fcMax), limit: info.temp[2] }));
  const cold: Risk = fcMin <= info.temp[0] ? "high" : fcMin <= info.temp[0] + 3 ? "moderate" : "low";
  if (cold !== "low") reasons.push(msg("wx.cold", { crop: cropKey, min: Math.round(fcMin), limit: info.temp[0] }));
  if (w.current.humidity >= 85 && w.current.temperature >= 22) reasons.push(msg("wx.humid", { humidity: Math.round(w.current.humidity) }));
  if (reasons.length === 0) reasons.push(msg("wx.calm", { crop: cropKey }));

  const risks = [drought, excessRain, heat, cold];
  const riskMean = risks.reduce((a, r) => a + RISK_POINTS[r], 0) / risks.length;
  const score = Math.round(0.35 * tempScore + 0.25 * rainScore + 0.4 * riskMean);

  const advice =
    heat === "high" ? msg("wx.advice.heat")
    : drought === "high" ? msg("wx.advice.drought")
    : excessRain === "high" ? msg("wx.advice.excess")
    : cold === "high" ? msg("wx.advice.cold")
    : risks.includes("moderate") ? msg("wx.advice.watch")
    : msg("wx.advice.ok");

  let sowing: Msg;
  if (info.windows.length === 0) {
    sowing = msg("wx.sow.perennial");
  } else {
    const starts = info.windows.map(([s]) => s);
    const open = starts.some((s) => month === s || month === (s % 12) + 1);
    if (open) sowing = msg("wx.sow.now");
    else {
      const next = [...starts].sort((a, b) => ((a - month + 12) % 12) - ((b - month + 12) % 12))[0] ?? month;
      sowing = msg("wx.sow.next", { month: `@month.${next}` });
    }
  }

  return { score, tempScore, rainScore, drought, excessRain, heat, cold, monthlyNeed, reasons, advice, sowing };
}

export interface WeatherAlert {
  level: "warn" | "info" | "good";
  message: Msg;
}

/**
 * Field-work warnings for the coming week, read straight from the forecast and the current
 * reading. Crop-independent; the per-crop risks come from assessWeather.
 */
export function weatherAlerts(w: WeatherData): WeatherAlert[] {
  const out: WeatherAlert[] = [];
  const days = w.forecast;
  const rains = nums(days.map((d) => d.rain));
  const total = rains.reduce((a, b) => a + b, 0);
  const wettest = days.reduce<(typeof days)[number] | null>((best, d) => ((d.rain ?? 0) > (best?.rain ?? 0) ? d : best), null);
  if (wettest && (wettest.rain ?? 0) >= 50) {
    out.push({ level: "warn", message: msg("wxa.heavyRain", { mm: Math.round(wettest.rain ?? 0), day: Number(wettest.date.slice(8, 10)), month: `@monthShort.${Number(wettest.date.slice(5, 7))}` }) });
  }
  const soon = days.slice(0, 2);
  const soonRain = nums(soon.map((d) => d.rain)).reduce((a, b) => a + b, 0);
  const soonProb = Math.max(0, ...nums(soon.map((d) => d.rainProb ?? null)));
  if (soonRain >= 10 || soonProb >= 70) out.push({ level: "warn", message: msg("wxa.rainSoon", { mm: Math.round(soonRain), prob: Math.round(soonProb) }) });
  else if (rains.length >= 5 && total < 2) out.push({ level: "info", message: msg("wxa.dryWeek") });
  const maxes = nums(days.map((d) => d.tMax));
  const mins = nums(days.map((d) => d.tMin));
  if (maxes.length && Math.max(...maxes) >= 40) out.push({ level: "warn", message: msg("wxa.heat", { max: Math.round(Math.max(...maxes)) }) });
  if (mins.length && Math.min(...mins) <= 5) out.push({ level: "warn", message: msg("wxa.cold", { min: Math.round(Math.min(...mins)) }) });
  if ((w.current.wind ?? 0) >= 30) out.push({ level: "warn", message: msg("wxa.wind", { speed: Math.round(w.current.wind ?? 0) }) });
  if (w.current.humidity >= 85 && w.current.temperature >= 22) out.push({ level: "info", message: msg("wxa.humid", { humidity: Math.round(w.current.humidity) }) });
  if (out.length === 0) out.push({ level: "good", message: msg("wxa.calm") });
  return out;
}
