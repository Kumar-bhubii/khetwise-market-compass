import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CloudRain, Droplets, Mountain, Thermometer } from "lucide-react";
import type { WeatherAssessment, WeatherData } from "@/lib/agri/types";
import { ClientOnlyChart } from "@/components/layout/ClientOnlyChart";
import { useI18n } from "@/lib/i18n";
import { WeatherAlerts } from "./WeatherLive";
import { Empty, Meter, Panel, RiskBadge, Tag, type RankedCrop } from "./shared";

const tooltipStyle = { borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)", fontSize: 12 };

function Tile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{icon}{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
    </div>
  );
}

/** Current conditions, the 7-day forecast and the usual climate of a place. */
export function WeatherOverview({ weather, tiles = true }: { weather: WeatherData; tiles?: boolean }) {
  const { t, lang } = useI18n();
  const locale = lang === "en" ? "en-IN" : `${lang}-IN`;
  const days = weather.forecast.map((d) => ({
    day: new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric" }).format(new Date(`${d.date}T00:00:00`)),
    max: d.tMax,
    min: d.tMin,
    rain: d.rain,
  }));
  const months = (weather.climate ?? []).map((c) => ({ month: t(`monthShort.${c.month}`), temp: c.temp, rain: c.rain }));

  return (
    <>
      {tiles && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={<Thermometer className="size-4 text-primary" />} label={t("wxd.temp")} value={`${weather.current.temperature} °C`} />
        <Tile icon={<Droplets className="size-4 text-primary" />} label={t("wxd.humidity")} value={`${weather.current.humidity}%`} />
        <Tile icon={<CloudRain className="size-4 text-primary" />} label={t("wxd.rain90")} value={weather.rainfall90 === null ? t("common.noData") : `${weather.rainfall90} ${t("unit.mm")}`} />
        <Tile icon={<Mountain className="size-4 text-primary" />} label={t("geo.elevation")} value={weather.elevation === null ? t("common.noData") : `${Math.round(weather.elevation)} m`} />
      </div>}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border bg-card p-5">
          <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">{t("wxd.forecast")}</p><Tag kind="live" /></div>
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("wxd.forecastNote")}</p>
          <ClientOnlyChart className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={days} margin={{ top: 5, right: 0, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="t" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} unit="°" />
                <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={34} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="r" dataKey="rain" name={t("wxd.rainMm")} fill="var(--chart-5)" radius={[6, 6, 0, 0]} />
                <Line yAxisId="t" type="monotone" dataKey="max" name={t("wxd.max")} stroke="var(--chart-4)" strokeWidth={2.5} dot={false} />
                <Line yAxisId="t" type="monotone" dataKey="min" name={t("wxd.min")} stroke="var(--chart-1)" strokeWidth={2.5} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </ClientOnlyChart>
        </div>
        <div className="rounded-3xl border bg-card p-5">
          <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">{t("wxd.climate")}</p><Tag kind="history" /></div>
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("wxd.climateNote", { years: weather.climateYears })}</p>
          {months.length === 12 ? (
            <ClientOnlyChart className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={months} margin={{ top: 5, right: 0, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
                  <YAxis yAxisId="t" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} unit="°" />
                  <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={34} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="r" dataKey="rain" name={t("wxd.rainMm")} fill="var(--chart-5)" radius={[6, 6, 0, 0]} />
                  <Line yAxisId="t" type="monotone" dataKey="temp" name={t("wxd.avgTemp")} stroke="var(--chart-1)" strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </ClientOnlyChart>
          ) : (
            <p className="mt-6 rounded-2xl bg-secondary/40 p-4 text-xs leading-5 text-muted-foreground">{t("wxd.climateMissing")}</p>
          )}
        </div>
      </div>

    </>
  );
}

/** What the weather means for one crop: risks, fit and advice. */
export function CropWeatherCard({ crop, weather }: { crop: string; weather: WeatherAssessment | null }) {
  const { t, tm } = useI18n();
  return (
          <article className="hover-lift rounded-3xl border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <h4 className="font-display text-2xl font-semibold">{t(`crop.${crop}`)}</h4>
              {weather && <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-primary">{weather.score}/100</span>}
            </div>
            {weather ? (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <RiskBadge risk={weather.drought} label={t("wx.label.drought")} />
                  <RiskBadge risk={weather.excessRain} label={t("wx.label.excess")} />
                  <RiskBadge risk={weather.heat} label={t("wx.label.heat")} />
                  <RiskBadge risk={weather.cold} label={t("wx.label.cold")} />
                </div>
                <div className="mt-4 space-y-3">
                  <Meter label={t("wx.tempFit")} value={weather.tempScore} />
                  <Meter label={t("wx.rainFit")} value={weather.rainScore} />
                </div>
                <ul className="mt-4 space-y-1.5 text-xs leading-5 text-muted-foreground">{weather.reasons.map((r, i) => <li key={`${r.k}-${i}`}>• {tm(r)}</li>)}</ul>
                <p className="mt-3 border-t pt-3 text-xs leading-5"><strong>{tm(weather.advice)}</strong> {tm(weather.sowing)}</p>
              </>
            ) : (
              <p className="mt-4 text-xs text-muted-foreground">{t("wx.unavailable")}</p>
            )}
          </article>
  );
}

export function WeatherDashboard({ weather, crops }: { weather: WeatherData | null; crops: RankedCrop[] }) {
  const { t } = useI18n();
  if (!weather) {
    return (
      <Panel id="weather-risk" eyebrow={t("wxd.eyebrow")} title={t("wxd.title")}>
        <Empty text={t("wxd.unavailable")} />
      </Panel>
    );
  }
  return (
    <Panel id="weather-risk" eyebrow={t("wxd.eyebrow")} title={t("wxd.title")} note={t("wxd.note", { place: weather.place })}>
      <WeatherOverview weather={weather} />
      <div className="mt-4"><WeatherAlerts weather={weather} /></div>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {crops.map((crop) => (
          <CropWeatherCard key={crop.crop} crop={crop.crop} weather={crop.weather} />
        ))}
      </div>
    </Panel>
  );
}
