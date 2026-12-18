import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, Check, CloudSun, LoaderCircle, LocateFixed, MapPin, Sparkles, BrainCircuit, IndianRupee } from "lucide-react";
import { toast } from "sonner";
import { getWeather, runRecommendation } from "@/lib/agri/recommend.functions";
import { loadWeather } from "@/lib/agri/weather-client";
import { climateSchema, locationSchema, recommendationInputSchema, soilSchema } from "@/lib/agri/validation";
import { INDIAN_STATES, SOIL_TYPES } from "@/lib/agri/crops";
import type { RecommendationInput } from "@/lib/agri/types";
import { findState, parseSoilSpeech } from "@/lib/agri/voice-parse";
import { useI18n } from "@/lib/i18n";
import { VoiceButton } from "@/components/agri/VoiceButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface RecommendationFormProps {
  onResult: (result: Awaited<ReturnType<typeof runRecommendation>>) => void;
}

interface FormState {
  farmName: string;
  state: string;
  district: string;
  village: string;
  latitude: number | null;
  longitude: number | null;
  N: string;
  P: string;
  K: string;
  ph: string;
  soilType: string;
  moisture: string;
  soilTemperature: string;
  temperature: string;
  humidity: string;
  rainfall: string;
  climateSource: "live" | "manual";
}

const initialForm: FormState = {
  farmName: "",
  state: "Punjab",
  district: "Ludhiana",
  village: "",
  latitude: null,
  longitude: null,
  N: "90",
  P: "42",
  K: "43",
  ph: "6.5",
  soilType: "Alluvial",
  moisture: "35",
  soilTemperature: "24",
  temperature: "21",
  humidity: "82",
  rainfall: "200",
  climateSource: "manual",
};

const steps = ["form.step.location", "form.step.soil", "form.step.climate"];

function Field({ id, label, unit, value, onChange, min, max, step = "any", required = true }: {
  id: string;
  label: string;
  unit?: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-foreground/75">{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          required={required}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 rounded-xl bg-background pr-16"
        />
        {unit && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] text-muted-foreground">{unit}</span>}
      </div>
    </div>
  );
}

export function RecommendationForm({ onResult }: RecommendationFormProps) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(initialForm);
  const [weatherPlace, setWeatherPlace] = useState<string | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const { t } = useI18n();
  const weather = useServerFn(getWeather);
  const recommend = useServerFn(runRecommendation);

  const weatherMutation = useMutation({
    // Only a fresh live reading may fill the form; an earlier stored one is never used here.
    mutationFn: (data: { state: string; district: string; village: string; latitude: number | null; longitude: number | null }) =>
      loadWeather((q) => weather({ data: q }), data, { allowCached: false }),
    onError: () => toast.error(t("form.weatherFailed")),
  });
  const recommendationMutation = useMutation({
    mutationFn: (data: RecommendationInput) => recommend({ data }),
    onSuccess: (result) => {
      onResult(result);
      window.setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
      toast.success(t("form.ready"));
    },
    onError: () => toast.error(t("form.failed")),
  });

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "temperature" || key === "humidity" || key === "rainfall") {
      setForm((current) => ({ ...current, [key]: value, climateSource: "manual" }));
    }
  }

  function toInput(): RecommendationInput {
    return {
      location: {
        farmName: form.farmName.trim(),
        state: form.state,
        district: form.district.trim(),
        village: form.village.trim(),
        latitude: form.latitude,
        longitude: form.longitude,
      },
      soil: {
        N: Number(form.N),
        P: Number(form.P),
        K: Number(form.K),
        ph: Number(form.ph),
        soilType: form.soilType,
        moisture: form.moisture.trim() ? Number(form.moisture) : null,
        soilTemperature: form.soilTemperature.trim() ? Number(form.soilTemperature) : null,
      },
      climate: {
        temperature: Number(form.temperature),
        humidity: Number(form.humidity),
        rainfall: Number(form.rainfall),
        source: form.climateSource,
      },
    };
  }

  function validate(targetStep: number) {
    const input = toInput();
    const schema = targetStep === 0 ? locationSchema : targetStep === 1 ? soilSchema : recommendationInputSchema;
    const parsed = schema.safeParse(targetStep === 0 ? input.location : targetStep === 1 ? input.soil : input);
    if (!parsed.success) {
      toast.error(t("form.checkValues"));
      return false;
    }
    return true;
  }

  function next() {
    if (validate(step)) setStep((current) => Math.min(2, current + 1));
  }

  function fetchLocalWeather() {
    if (!validate(0)) return;
    const { location } = toInput();
    weatherMutation.mutate(location, {
      onSuccess: (result) => {
        if (!result.ok) {
          toast.error(t(result.reason === "not-found" ? "form.weatherNotFound" : "form.weatherFailed"));
          return;
        }
        const live = result.data;
        setForm((current) => ({
          ...current,
          latitude: live.latitude,
          longitude: live.longitude,
          temperature: String(live.avgTemperature30 ?? live.current.temperature),
          humidity: String(live.current.humidity),
          rainfall: String(live.monthlyRainfall ?? 0),
          climateSource: "live",
        }));
        setWeatherPlace(live.place);
        toast.success(t("form.weatherAdded"));
      },
    });
  }

  function useCoordinates() {
    if (!navigator.geolocation) {
      toast.error(t("form.gpsUnavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      setForm((current) => ({ ...current, latitude: position.coords.latitude, longitude: position.coords.longitude }));
      toast.success(t("form.gpsAdded"));
    }, () => toast.error(t("form.gpsDenied")));
  }

  function speakPlace(key: "district" | "village", text: string) {
    const state = findState(text, (name) => t(`state.${name}`));
    setHeard(text);
    setForm((current) => ({ ...current, [key]: text.replace(/[.।]$/, ""), ...(state ? { state } : {}) }));
  }

  function speakSoil(text: string) {
    const spoken = parseSoilSpeech(text);
    setHeard(text);
    const found = Object.keys(spoken).length;
    if (found === 0) {
      toast.message(t("voice.soilNone"));
      return;
    }
    setForm((current) => ({
      ...current,
      ...(spoken.N !== undefined ? { N: String(spoken.N) } : {}),
      ...(spoken.P !== undefined ? { P: String(spoken.P) } : {}),
      ...(spoken.K !== undefined ? { K: String(spoken.K) } : {}),
      ...(spoken.ph !== undefined ? { ph: String(spoken.ph) } : {}),
      ...(spoken.moisture !== undefined ? { moisture: String(spoken.moisture) } : {}),
    }));
    toast.success(t("voice.soilFilled", { count: found }));
  }

  function submit() {
    if (!validate(2)) return;
    recommendationMutation.mutate(toInput());
  }

  return (
    <div id="recommendation" className="scroll-mt-28 overflow-hidden rounded-[28px] border border-primary/10 bg-card shadow-[0_24px_80px_-32px_oklch(0.28_0.06_150_/_0.35)]">
      <div className="border-b bg-secondary/45 px-6 py-5 sm:px-7">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{t("form.eyebrow")}</p>
            <h2 className="mt-1 font-display text-2xl font-semibold">{t("form.title")}</h2>
          </div>
          <span className="rounded-full bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground">{t("form.stepOf", { step: step + 1 })}</span>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {steps.map((label, index) => (
            <div key={label} className="min-w-0">
              <div className={`h-1.5 rounded-full transition-colors duration-300 ${index <= step ? "bg-primary" : "bg-border"}`} />
              <p className={`mt-2 truncate text-[11px] font-semibold ${index <= step ? "text-primary" : "text-muted-foreground"}`}>{index < step ? "✓ " : ""}{t(label)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="p-6 sm:p-7">
        {recommendationMutation.isPending && (
          <div role="status" className="animate-rise mb-6 rounded-2xl border border-primary/20 bg-secondary/40 p-5">
            <p className="text-sm font-semibold">{t("form.working.title")}</p>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              {[
                { icon: BrainCircuit, text: t("form.working.model") },
                { icon: CloudSun, text: t("form.working.weather", { place: [form.district, t(`state.${form.state}`)].filter(Boolean).join(", ") }) },
                { icon: IndianRupee, text: t("form.working.market") },
              ].map((row) => (
                <li key={row.text} className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-background text-primary"><row.icon className="size-4" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">{row.text}</span>
                  <LoaderCircle className="size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] leading-4 text-muted-foreground">{t("form.working.note")}</p>
          </div>
        )}
        {step === 0 && (
          <div key="location" className="animate-rise space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="farm-name">{t("form.farmName")} <span className="font-normal text-muted-foreground">{t("form.optional")}</span></Label>
              <div className="flex gap-2"><Input id="farm-name" value={form.farmName} onChange={(e) => update("farmName", e.target.value)} placeholder={t("form.farmNamePh")} className="h-11 rounded-xl" /><VoiceButton field={t("form.farmName")} onText={(text) => update("farmName", text)} /></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("form.state")}</Label>
                <Select value={form.state} onValueChange={(value) => update("state", value)}>
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>{INDIAN_STATES.map((state) => <SelectItem key={state} value={state}>{t(`state.${state}`)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label htmlFor="district">{t("form.district")}</Label><div className="flex gap-2"><Input id="district" required value={form.district} onChange={(e) => update("district", e.target.value)} className="h-11 rounded-xl" /><VoiceButton field={t("form.district")} onText={(text) => speakPlace("district", text)} /></div></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="village">{t("form.village")} <span className="font-normal text-muted-foreground">{t("form.optional")}</span></Label><div className="flex gap-2"><Input id="village" value={form.village} onChange={(e) => update("village", e.target.value)} className="h-11 rounded-xl" /><VoiceButton field={t("form.village")} onText={(text) => speakPlace("village", text)} /></div><p className="text-[11px] leading-4 text-muted-foreground">{t("voice.hint")}</p></div>
            <div className="rounded-2xl border border-dashed border-primary/25 bg-secondary/35 p-4">
              <div className="flex items-start gap-3">
                <CloudSun className="mt-0.5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{t("form.useWeather")}</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{t("form.useWeatherNote")}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={fetchLocalWeather} disabled={weatherMutation.isPending} className="rounded-full bg-background text-primary">
                  {weatherMutation.isPending ? <LoaderCircle className="animate-spin" /> : <CloudSun />} {t("form.fetchWeather")}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={useCoordinates} className="rounded-full text-primary"><LocateFixed /> {t("form.useGps")}</Button>
              </div>
              {form.latitude !== null && form.longitude !== null && <p className="mt-3 text-xs text-muted-foreground">{t("form.gpsValue", { lat: form.latitude.toFixed(3), lon: form.longitude.toFixed(3) })}</p>}
              {weatherPlace && <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary"><Check /> {weatherPlace}</p>}
            </div>
          </div>
        )}

        {step === 1 && (
          <div key="soil" className="animate-rise space-y-5">
            <p className="rounded-xl bg-secondary/45 px-4 py-3 text-xs leading-5 text-muted-foreground">{t("form.soilNote")}</p>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-primary/25 px-4 py-3"><VoiceButton withLabel field={t("voice.soilValues")} onText={speakSoil} /><p className="min-w-0 flex-1 text-[11px] leading-4 text-muted-foreground">{heard ? t("voice.heard", { text: heard }) : t("voice.soilHint")}</p></div>
            <div className="grid grid-cols-3 gap-3">
              <Field id="nitrogen" label={t("form.n")} unit={t("unit.kgha")} min={0} max={300} value={form.N} onChange={(v) => update("N", v)} />
              <Field id="phosphorus" label={t("form.p")} unit={t("unit.kgha")} min={0} max={300} value={form.P} onChange={(v) => update("P", v)} />
              <Field id="potassium" label={t("form.k")} unit={t("unit.kgha")} min={0} max={400} value={form.K} onChange={(v) => update("K", v)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="ph" label={t("feature.ph")} min={0} max={14} step="0.1" value={form.ph} onChange={(v) => update("ph", v)} />
              <div className="space-y-1.5">
                <Label>{t("form.soilType")}</Label>
                <Select value={form.soilType} onValueChange={(value) => update("soilType", value)}>
                  <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>{SOIL_TYPES.map((soil) => <SelectItem key={soil} value={soil}>{t(`soil.${soil}`)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="moisture" label={t("form.moisture")} unit="%" min={0} max={100} required={false} value={form.moisture} onChange={(v) => update("moisture", v)} />
              <Field id="soil-temp" label={t("form.soilTemp")} unit="°C" min={-10} max={60} required={false} value={form.soilTemperature} onChange={(v) => update("soilTemperature", v)} />
            </div>
          </div>
        )}

        {step === 2 && (
          <div key="climate" className="animate-rise space-y-5">
            <div className="flex items-center justify-between rounded-xl bg-secondary/45 px-4 py-3 text-xs text-muted-foreground">
              <span>{form.climateSource === "live" ? t("form.climateLive") : t("form.climateManual")}</span>
              <button type="button" className="font-semibold text-primary hover:underline" onClick={fetchLocalWeather} disabled={weatherMutation.isPending}>{weatherMutation.isPending ? t("common.loading") : t("form.refresh")}</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="temperature" label={t("form.temp")} unit="°C" min={-10} max={60} value={form.temperature} onChange={(v) => update("temperature", v)} />
              <Field id="humidity" label={t("form.humidity")} unit="%" min={0} max={100} value={form.humidity} onChange={(v) => update("humidity", v)} />
            </div>
            <Field id="rainfall" label={t("form.rain")} unit={t("unit.mm")} min={0} max={5000} value={form.rainfall} onChange={(v) => update("rainfall", v)} />
            <div className="rounded-2xl border bg-background p-4">
              <div className="flex gap-3"><Sparkles className="mt-0.5 shrink-0 text-accent-foreground" /><p className="text-xs leading-5 text-muted-foreground">{t("form.modelNote")}</p></div>
            </div>
          </div>
        )}

        <div className="mt-7 flex items-center justify-between gap-3">
          {step > 0 ? <Button type="button" variant="ghost" onClick={() => setStep((current) => current - 1)} className="rounded-full"><ArrowLeft /> {t("common.back")}</Button> : <span className="hidden sm:block" />}
          {step < 2 ? (
            <Button type="button" onClick={next} className="ml-auto h-11 rounded-full px-6">{t("common.continue")} <ArrowRight /></Button>
          ) : (
            <Button type="button" onClick={submit} disabled={recommendationMutation.isPending} className="ml-auto h-11 rounded-full px-5 sm:px-6">
              {recommendationMutation.isPending ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
              {recommendationMutation.isPending ? t("form.analyzing") : t("form.submit")}
            </Button>
          )}
        </div>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground"><MapPin /> {t("form.noAccount")}</p>
      </div>
    </div>
  );
}
