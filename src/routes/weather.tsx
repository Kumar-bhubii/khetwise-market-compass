import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudSun, LoaderCircle, LocateFixed } from "lucide-react";
import { toast } from "sonner";
import { CropWeatherCard, WeatherOverview } from "@/components/agri/results/WeatherDashboard";
import { Empty } from "@/components/agri/results/shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CROPS, INDIAN_STATES } from "@/lib/agri/crops";
import { getWeather } from "@/lib/agri/recommend.functions";
import type { WeatherData } from "@/lib/agri/types";
import { assessWeather } from "@/lib/agri/weather-risk";
import { useI18n } from "@/lib/i18n";

const TITLE = "Weather insights — AgriSmart";
const DESCRIPTION = "Current weather, the 7-day forecast and the usual climate for your village or district from Open-Meteo, and what they mean for a crop you choose.";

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

function WeatherInsights() {
  const { t } = useI18n();
  const fetchWeather = useServerFn(getWeather);
  const [place, setPlace] = useState({ state: "Punjab", district: "Ludhiana", village: "" });
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [failed, setFailed] = useState(false);
  const [crop, setCrop] = useState("rice");

  const load = useMutation({
    mutationFn: (point: { latitude: number | null; longitude: number | null }) => fetchWeather({ data: { ...place, ...point } }),
    onSuccess: (result) => {
      if (result.ok) {
        setWeather(result);
        setFailed(false);
      } else {
        setWeather(null);
        setFailed(true);
      }
    },
    onError: () => {
      setWeather(null);
      setFailed(true);
    },
  });

  function useGps() {
    if (!navigator.geolocation) {
      toast.error(t("form.gpsUnavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => load.mutate({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => toast.error(t("form.gpsDenied")),
    );
  }

  const info = CROPS[crop];
  // The reading carries the place's own clock time, e.g. "2026-12-18T15:00".
  const month = weather ? Number(weather.observedAt.slice(5, 7)) || new Date().getMonth() + 1 : 1;
  const assessment = weather && info ? assessWeather(crop, info, weather, month) : null;
  const observed = weather?.observedAt.replace("T", " ") ?? "";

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
            load.mutate({ latitude: null, longitude: null });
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
            <Label htmlFor="wx-district" className="text-xs font-semibold">{t("form.district")}</Label>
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
            <Button type="button" variant="ghost" onClick={useGps} disabled={load.isPending} className="h-11 rounded-full text-primary"><LocateFixed /> {t("form.useGps")}</Button>
          </div>
        </form>
      </PageHeader>

      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8" aria-live="polite">
        {failed && <div role="alert"><Empty text={t("form.weatherNotFound")} /></div>}
        {!weather && !failed && <Empty text={t("wxp.empty")} />}
        {weather && (
          <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-semibold tracking-tight">{weather.place}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("wxp.observed", { time: observed })}</p>
              </div>
            </div>
            <WeatherOverview weather={weather} />

            <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_minmax(0,420px)] lg:items-start">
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
              <CropWeatherCard crop={crop} weather={assessment} />
            </div>
          </>
        )}
      </section>
    </>
  );
}
