import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudOff, CloudSun, LoaderCircle, LocateFixed, MapPin, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatFetched } from "@/components/agri/FeedBadge";
import { CropWeatherCard, WeatherOverview } from "@/components/agri/results/WeatherDashboard";
import { HourlyStrip, WeatherAlerts, WeatherNow, WeatherSkeleton, WeekList } from "@/components/agri/results/WeatherLive";
import { Empty } from "@/components/agri/results/shared";
import { Reveal } from "@/components/layout/Motion";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CROPS, INDIAN_STATES } from "@/lib/agri/crops";
import { getWeather } from "@/lib/agri/recommend.functions";
import { loadWeather, type WeatherLoad } from "@/lib/agri/weather-client";
import type { WeatherQuery } from "@/lib/agri/weather-live";
import { assessWeather } from "@/lib/agri/weather-risk";
import { useI18n } from "@/lib/i18n";

const TITLE = "Weather insights — AgriSmart";
const DESCRIPTION = "Live weather, the hourly and 7-day forecast and the usual climate for your village or district from Open-Meteo, with farm warnings and what the weather means for a crop you choose.";

export const Route = createFileRoute("/weather")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WeatherInsights,
});

const PLACE_KEY = "agrismart.weather.place";
const DEFAULT_PLACE = { state: "Punjab", district: "Ludhiana", village: "" };
type Place = typeof DEFAULT_PLACE;

const STATUS_STYLE = {
  live: "bg-primary text-primary-foreground",
  cached: "bg-accent/40 text-accent-foreground",
  unavailable: "bg-destructive/10 text-destructive",
};

function WeatherInsights() {
  const { t, lang } = useI18n();
  const askServer = useServerFn(getWeather);
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [loaded, setLoaded] = useState<WeatherLoad | null>(null);
  const [crop, setCrop] = useState("rice");
  const lastQuery = useRef<WeatherQuery | null>(null);

  const load = useMutation({
    mutationFn: (query: WeatherQuery) => {
      lastQuery.current = query;
      return loadWeather((q) => askServer({ data: q }), query);
    },
    onSuccess: (result, query) => {
      setLoaded(result);
      if (result.ok && query.district) {
        try {
          window.localStorage.setItem(PLACE_KEY, JSON.stringify({ state: query.state, district: query.district, village: query.village }));
        } catch {
          // The place is simply not remembered for next time.
        }
      }
    },
    onError: () => setLoaded({ ok: false, reason: "unreachable" }),
  });
  const { mutate } = load;

  // Opens with real weather for the place used last time (or the default) instead of an empty page.
  useEffect(() => {
    let start = DEFAULT_PLACE;
    try {
      const saved = JSON.parse(window.localStorage.getItem(PLACE_KEY) ?? "null") as Partial<Place> | null;
      if (saved && typeof saved.state === "string" && typeof saved.district === "string" && saved.district) {
        start = { state: saved.state, district: saved.district, village: typeof saved.village === "string" ? saved.village : "" };
      }
    } catch {
      // A damaged saved place falls back to the default.
    }
    setPlace(start);
    mutate({ ...start, latitude: null, longitude: null });
  }, [mutate]);

  function useGps() {
    if (!navigator.geolocation) {
      toast.error(t("form.gpsUnavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      // No typed place is sent, so the reading is named after where the GPS point really is.
      (position) => mutate({ state: "", district: "", village: "", latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => toast.error(t("form.gpsDenied")),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  }

  const weather = loaded?.ok ? loaded.data : null;
  const status = loaded?.ok ? loaded.status : "unavailable";
  const info = CROPS[crop];
  // The reading carries the place's own clock time, e.g. "2026-12-18T15:00".
  const month = weather ? Number(weather.observedAt.slice(5, 7)) || new Date().getMonth() + 1 : 1;
  const assessment = weather && info ? assessWeather(crop, info, weather, month) : null;
  const observed = weather?.observedAt.replace("T", " ") ?? "";
  const fetchedAt = weather?.detail?.fetchedAt ?? null;

  return (
    <>
      <PageHeader eyebrow={t("nav.weather")} title={t("wxp.title")} intro={t("wxp.intro")}>
        <form
          className="mt-8 grid max-w-4xl gap-3 rounded-3xl border bg-card p-5 sm:grid-cols-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!place.district.trim()) {
              toast.error(t("form.checkValues"));
              return;
            }
            mutate({ ...place, latitude: null, longitude: null });
          }}
        >
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">{t("form.state")}</Label>
            <Select value={place.state} onValueChange={(state) => setPlace((p) => ({ ...p, state }))}>
              <SelectTrigger className="h-11 rounded-xl" aria-label={t("form.state")}><SelectValue /></SelectTrigger>
              <SelectContent>{INDIAN_STATES.map((s) => <SelectItem key={s} value={s}>{t(`state.${s}`)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wx-district" className="text-xs font-semibold">{t("wxp.district")}</Label>
            <Input id="wx-district" required maxLength={60} value={place.district} onChange={(e) => setPlace((p) => ({ ...p, district: e.target.value }))} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wx-village" className="text-xs font-semibold">{t("form.village")} <span className="font-normal text-muted-foreground">{t("form.optional")}</span></Label>
            <Input id="wx-village" maxLength={80} value={place.village} onChange={(e) => setPlace((p) => ({ ...p, village: e.target.value }))} className="h-11 rounded-xl" />
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
            <Button type="submit" disabled={load.isPending} className="h-11 rounded-full px-6">
              {load.isPending ? <LoaderCircle className="animate-spin" /> : <CloudSun />} {t("wxp.show")}
            </Button>
            <Button type="button" variant="ghost" onClick={useGps} disabled={load.isPending} className="h-11 rounded-full text-primary"><LocateFixed /> {t("wxp.useGps")}</Button>
          </div>
        </form>
      </PageHeader>

      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8" aria-live="polite" aria-busy={load.isPending}>
        {load.isPending && <WeatherSkeleton />}

        {!load.isPending && loaded && !loaded.ok && (
          <div role="alert" className="rounded-3xl border border-destructive/25 bg-destructive/5 p-8 text-center">
            <CloudOff className="mx-auto size-9 text-destructive" aria-hidden="true" />
            <p className="mt-3 inline-flex rounded-full bg-destructive/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-destructive">{t("feed.unavailable")}</p>
            <h2 className="mt-3 font-display text-2xl font-semibold">{t(loaded.reason === "not-found" ? "wxp.notFound.title" : "wxp.down.title")}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{t(loaded.reason === "not-found" ? "wxp.notFound.text" : "wxp.down.text")}</p>
            {loaded.reason === "unreachable" && (
              <Button type="button" variant="outline" className="mt-5 rounded-full" onClick={() => lastQuery.current && mutate(lastQuery.current)}>
                <RefreshCw /> {t("common.tryAgain")}
              </Button>
            )}
          </div>
        )}

        {!load.isPending && !loaded && <Empty text={t("wxp.empty")} />}

        {!load.isPending && weather && (
          <div key={`${weather.latitude},${weather.longitude},${fetchedAt}`} className="animate-rise">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                <h2 className="flex items-start gap-2 font-display text-3xl font-semibold tracking-tight"><MapPin className="mt-1.5 size-6 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0 break-words">{weather.place}</span></h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("wxp.coords", { lat: weather.latitude.toFixed(3), lon: weather.longitude.toFixed(3) })} · {t("wxp.observed", { time: observed })}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide ${STATUS_STYLE[status]}`}>
                  <span className={`size-2 rounded-full bg-current ${status === "live" ? "animate-pulse motion-reduce:animate-none" : ""}`} aria-hidden="true" />
                  {t(`feed.${status}`)}
                </span>
                {fetchedAt && <span className="text-sm text-muted-foreground">{t("feed.updated", { time: formatFetched(fetchedAt, lang) })}</span>}
                <Button type="button" variant="ghost" size="sm" className="rounded-full text-primary" onClick={() => lastQuery.current && mutate(lastQuery.current)}>
                  <RefreshCw /> {t("form.refresh")}
                </Button>
              </div>
            </div>

            {status === "cached" && (
              <p role="status" className="mb-5 rounded-2xl border border-accent/60 bg-accent/15 p-4 text-sm leading-6 text-accent-foreground">{t("wxp.cachedNote")}</p>
            )}

            <WeatherNow weather={weather} />
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="grid min-w-0 grid-cols-1 content-start gap-4">
                <HourlyStrip weather={weather} />
                <WeatherAlerts weather={weather} />
              </div>
              <WeekList weather={weather} />
            </div>

            <Reveal className="mt-10">
              <p className="eyebrow">{t("wxp.trend.eyebrow")}</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight">{t("wxp.trend.title")}</h2>
              <div className="mt-5"><WeatherOverview weather={weather} tiles={false} /></div>
            </Reveal>

            <Reveal className="mt-10 grid gap-6 lg:grid-cols-[1fr_minmax(0,420px)] lg:items-start">
              <div>
                <p className="eyebrow">{t("wxp.crop.eyebrow")}</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight">{t("wxp.crop.title")}</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{t("wxp.crop.note")}</p>
                <div className="mt-5 max-w-xs space-y-1.5">
                  <Label className="text-xs font-semibold">{t("soilp.crop")}</Label>
                  <Select value={crop} onValueChange={setCrop}>
                    <SelectTrigger className="h-11 rounded-xl" aria-label={t("soilp.crop")}><SelectValue /></SelectTrigger>
                    <SelectContent>{Object.keys(CROPS).map((id) => <SelectItem key={id} value={id}>{t(`crop.${id}`)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div key={crop} className="animate-rise"><CropWeatherCard crop={crop} weather={assessment} /></div>
            </Reveal>
          </div>
        )}
      </section>
    </>
  );
}
