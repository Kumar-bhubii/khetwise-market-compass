import {
  Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudRainWind, CloudSnow, CloudSun, Cloudy,
  Droplets, Info, Moon, Navigation, ShieldCheck, Sun, Sunrise, Sunset, Thermometer, TriangleAlert, Umbrella, Wind, type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { WeatherData } from "@/lib/agri/types";
import { compassPoint, weatherKind, type WeatherKind } from "@/lib/agri/weather-codes";
import { weatherAlerts } from "@/lib/agri/weather-risk";
import { useI18n } from "@/lib/i18n";

const ICONS: Record<WeatherKind, LucideIcon> = {
  clear: Sun,
  mainlyClear: CloudSun,
  partlyCloudy: CloudSun,
  overcast: Cloudy,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  freezingDrizzle: CloudDrizzle,
  rainLight: CloudDrizzle,
  rain: CloudRain,
  rainHeavy: CloudRainWind,
  freezingRain: CloudRain,
  snow: CloudSnow,
  showers: CloudRain,
  showersHeavy: CloudRainWind,
  snowShowers: CloudSnow,
  thunder: CloudLightning,
  thunderHail: CloudLightning,
  unknown: Cloud,
};

export function WeatherIcon({ code, isDay = true, className }: { code: number | null; isDay?: boolean; className?: string }) {
  const kind = weatherKind(code);
  const Icon = !isDay && kind === "clear" ? Moon : !isDay && (kind === "mainlyClear" || kind === "partlyCloudy") ? CloudMoon : ICONS[kind];
  return <Icon className={className} aria-hidden="true" />;
}

const clock = (iso: string | null | undefined) => (iso && iso.length >= 16 ? iso.slice(11, 16) : null);
const round = (n: number | null | undefined) => (typeof n === "number" ? Math.round(n) : null);

function Stat({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint?: string | null }) {
  return (
    <div className="hover-lift rounded-2xl border bg-card p-4">
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{icon}{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Current conditions: the reading itself, then everything measured alongside it. */
export function WeatherNow({ weather }: { weather: WeatherData }) {
  const { t } = useI18n();
  const d = weather.detail;
  const none = t("common.noData");
  const today = weather.forecast[0];
  const direction = typeof d?.windDirection === "number" ? d.windDirection : null;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
      <div className="relative overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground/70">{t("wxl.now")}</p>
        <div className="mt-4 flex items-center gap-5">
          <WeatherIcon code={weather.current.code} isDay={d?.isDay ?? true} className="animate-float size-20 shrink-0 text-accent" />
          <div>
            <p className="font-display text-6xl font-semibold leading-none tracking-tight">{Math.round(weather.current.temperature)}<span className="text-3xl">°C</span></p>
            <p className="mt-2 text-base font-semibold">{t(`wcode.${weatherKind(weather.current.code)}`)}</p>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-white/15 pt-5 text-sm">
          <div>
            <dt className="text-primary-foreground/65">{t("wxl.feels")}</dt>
            <dd className="mt-0.5 text-lg font-semibold">{round(d?.feelsLike) === null ? none : `${round(d?.feelsLike)} °C`}</dd>
          </div>
          <div>
            <dt className="text-primary-foreground/65">{t("wxl.highLow")}</dt>
            <dd className="mt-0.5 text-lg font-semibold">{round(today?.tMax) === null || round(today?.tMin) === null ? none : `${round(today?.tMax)}° / ${round(today?.tMin)}°`}</dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat icon={<Droplets className="size-4 text-primary" />} label={t("wxl.humidity")} value={`${Math.round(weather.current.humidity)}%`} />
        <Stat
          icon={<Wind className="size-4 text-primary" />}
          label={t("wxl.wind")}
          value={weather.current.wind === null ? none : `${Math.round(weather.current.wind)} ${t("unit.kmh")}`}
          hint={direction === null ? null : t("wxl.windFrom", { dir: `@compass.${compassPoint(direction)}` })}
        />
        <Stat
          icon={<Umbrella className="size-4 text-primary" />}
          label={t("wxl.rain")}
          value={`${weather.current.precipitation} ${t("unit.mm")}`}
          hint={typeof d?.rainProbToday === "number" ? t("wxl.rainChance", { pct: Math.round(d.rainProbToday) }) : null}
        />
        <Stat icon={<Cloud className="size-4 text-primary" />} label={t("wxl.cloud")} value={round(d?.cloudCover) === null ? none : `${round(d?.cloudCover)}%`} />
        <Stat icon={<Sunrise className="size-4 text-primary" />} label={t("wxl.sunrise")} value={clock(d?.sunrise) ?? none} />
        <Stat icon={<Sunset className="size-4 text-primary" />} label={t("wxl.sunset")} value={clock(d?.sunset) ?? none} />
        {direction !== null && (
          <p className="col-span-2 flex items-center gap-2 text-xs text-muted-foreground md:col-span-3">
            <Navigation className="size-3.5 text-primary transition-transform duration-700" style={{ transform: `rotate(${direction + 180}deg)` }} aria-hidden="true" />
            {t("wxl.windNote", { deg: Math.round(direction) })}
            {typeof d?.gusts === "number" ? ` ${t("wxl.gusts", { speed: Math.round(d.gusts) })}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}

/** The next 24 hours, hour by hour, in the place's own clock time. */
export function HourlyStrip({ weather }: { weather: WeatherData }) {
  const { t } = useI18n();
  const hours = weather.detail?.hourly ?? [];
  if (hours.length === 0) return null;
  return (
    <div className="rounded-3xl border bg-card p-5">
      <p className="text-sm font-semibold">{t("wxl.hourly")}</p>
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("wxl.hourlyNote")}</p>
      <ul className="mt-4 flex gap-2 overflow-x-auto pb-2" aria-label={t("wxl.hourly")}>
        {hours.map((h, i) => (
          <li key={h.time} className={`flex w-[68px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center ${i === 0 ? "bg-primary text-primary-foreground" : "bg-secondary/45"}`}>
            <span className="text-[11px] font-semibold">{i === 0 ? t("wxl.nowShort") : clock(h.time)}</span>
            <WeatherIcon code={h.code} isDay={h.isDay} className={`size-6 ${i === 0 ? "text-accent" : "text-primary"}`} />
            <span className="text-sm font-bold">{h.temp === null ? "–" : `${Math.round(h.temp)}°`}</span>
            <span className={`flex items-center gap-0.5 text-[10px] ${i === 0 ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
              <Droplets className="size-3" aria-hidden="true" />{h.rainProb === null ? "–" : `${Math.round(h.rainProb)}%`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Seven days, one row each: condition, high and low, rain amount and chance. */
export function WeekList({ weather }: { weather: WeatherData }) {
  const { t, lang } = useI18n();
  const locale = lang === "en" ? "en-IN" : `${lang}-IN`;
  const temps = weather.forecast.flatMap((d) => [d.tMax, d.tMin]).filter((v): v is number => typeof v === "number");
  const lo = temps.length ? Math.min(...temps) : 0;
  const span = temps.length ? Math.max(1, Math.max(...temps) - lo) : 1;
  return (
    <div className="rounded-3xl border bg-card p-5">
      <p className="text-sm font-semibold">{t("wxd.forecast")}</p>
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("wxd.forecastNote")}</p>
      <ul className="mt-3 divide-y">
        {weather.forecast.map((d, i) => {
          const day = i === 0 ? t("wxl.today") : new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric" }).format(new Date(`${d.date}T00:00:00`));
          const left = d.tMin === null ? 0 : ((d.tMin - lo) / span) * 100;
          const width = d.tMax === null || d.tMin === null ? 0 : Math.max(6, ((d.tMax - d.tMin) / span) * 100);
          return (
            <li key={d.date} className="grid grid-cols-[4.5rem_1.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
              <span className="font-semibold">{day}</span>
              <WeatherIcon code={d.code} className="size-5 text-primary" />
              <div className="min-w-0">
                <p className="truncate text-xs text-muted-foreground">{t(`wcode.${weatherKind(d.code)}`)}</p>
                <div className="mt-1.5 h-1.5 rounded-full bg-secondary" aria-hidden="true">
                  <div className="animate-grow-x h-full rounded-full bg-linear-to-r from-chart-1 to-chart-4" style={{ marginLeft: `${left}%`, width: `${Math.min(width, 100 - left)}%` }} />
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{d.tMax === null ? "–" : `${Math.round(d.tMax)}°`} <span className="font-normal text-muted-foreground">{d.tMin === null ? "–" : `${Math.round(d.tMin)}°`}</span></p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  {d.rain === null ? "–" : `${d.rain} ${t("unit.mm")}`}{typeof d.rainProb === "number" ? ` · ${Math.round(d.rainProb)}%` : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const ALERT_STYLE = {
  warn: { box: "border-destructive/25 bg-destructive/5", icon: <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" /> },
  info: { box: "border-accent/60 bg-accent/15", icon: <Info className="mt-0.5 size-4 shrink-0 text-accent-foreground" aria-hidden="true" /> },
  good: { box: "border-primary/20 bg-secondary/50", icon: <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /> },
};

/** Field-work warnings worked out from the forecast on screen. */
export function WeatherAlerts({ weather }: { weather: WeatherData }) {
  const { t, tm } = useI18n();
  const alerts = weatherAlerts(weather);
  return (
    <div className="rounded-3xl border bg-card p-5">
      <p className="flex items-center gap-2 text-sm font-semibold"><Thermometer className="size-4 text-primary" aria-hidden="true" />{t("wxa.title")}</p>
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("wxa.note")}</p>
      <ul className="mt-4 space-y-2">
        {alerts.map((a, i) => (
          <li key={`${a.message.k}-${i}`} className={`flex gap-2.5 rounded-2xl border p-3 text-sm leading-6 ${ALERT_STYLE[a.level].box}`}>
            {ALERT_STYLE[a.level].icon}
            <span>{tm(a.message)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WeatherSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t("wxl.loading")}>
      <div className="skeleton h-9 w-64" />
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,360px)_1fr]">
        <div className="skeleton h-64 rounded-3xl" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-24" />)}</div>
      </div>
      <div className="skeleton mt-4 h-40 rounded-3xl" />
    </div>
  );
}
