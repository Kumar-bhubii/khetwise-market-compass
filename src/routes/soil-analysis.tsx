import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CircleAlert } from "lucide-react";
import { Meter, MsgList } from "@/components/agri/results/shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CROPS, SOIL_TYPES } from "@/lib/agri/crops";
import { analyzeSoil, soilMatches, type CropProfiles } from "@/lib/agri/engine";
import { LIMITS } from "@/lib/agri/limits";
import { assessSoil } from "@/lib/agri/soil-advice";
import { soilSchema, toNumber } from "@/lib/agri/validation";
import profilesJson from "@/lib/ml/crop-profiles.json";
import { useI18n } from "@/lib/i18n";

const TITLE = "Soil analysis — AgriSmart";
const DESCRIPTION = "Enter nitrogen, phosphorus, potassium, pH and soil type to see how your soil reads, which crops it suits and what to improve.";

export const Route = createFileRoute("/soil-analysis")({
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
  component: SoilAnalysis,
});

const profiles = profilesJson as unknown as CropProfiles;
const NUTRIENTS = [
  { key: "N", id: "soil-n", label: "form.n" },
  { key: "P", id: "soil-p", label: "form.p" },
  { key: "K", id: "soil-k", label: "form.k" },
] as const;

function SoilAnalysis() {
  const { t, tm } = useI18n();
  const [form, setForm] = useState({ N: "90", P: "42", K: "43", ph: "6.5", soilType: "Alluvial", moisture: "" });
  const [crop, setCrop] = useState("rice");

  const soil = useMemo(() => {
    const parsed = soilSchema.safeParse({
      N: toNumber(form.N),
      P: toNumber(form.P),
      K: toNumber(form.K),
      ph: toNumber(form.ph),
      soilType: form.soilType,
      moisture: toNumber(form.moisture),
      soilTemperature: null,
    });
    return parsed.success ? parsed.data : null;
  }, [form]);

  const reading = soil ? analyzeSoil(soil) : null;
  const matches = soil ? soilMatches(soil, profiles, 5) : [];
  const profile = profiles[crop];
  const fit = soil && profile ? assessSoil(crop, CROPS[crop], profile, soil) : null;
  const cropLabel = t(`crop.${crop}`);

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <>
      <PageHeader eyebrow={t("nav.soil")} title={t("soilp.title")} intro={t("soilp.intro")} />

      <section className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-5 py-12 sm:px-8 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        <form className="rounded-[28px] border bg-card p-6 lg:sticky lg:top-36" onSubmit={(event) => event.preventDefault()}>
          <h2 className="font-display text-2xl font-semibold">{t("soilp.form.title")}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("soilp.form.note")}</p>
          <div className="mt-5 grid grid-cols-2 gap-4">
            {NUTRIENTS.map((n) => (
              <div key={n.key} className="space-y-1.5">
                <Label htmlFor={n.id} className="text-xs font-semibold">{t(n.label)}</Label>
                <Input id={n.id} type="number" inputMode="decimal" min={LIMITS[n.key][0]} max={LIMITS[n.key][1]} value={form[n.key]} onChange={(e) => set(n.key, e.target.value)} className="h-11 rounded-xl" />
                <p className="text-[11px] text-muted-foreground">{t("unit.kgha")}</p>
              </div>
            ))}
            <div className="space-y-1.5">
              <Label htmlFor="soil-ph" className="text-xs font-semibold">{t("feature.ph")}</Label>
              <Input id="soil-ph" type="number" inputMode="decimal" step="0.1" min={LIMITS.ph[0]} max={LIMITS.ph[1]} value={form.ph} onChange={(e) => set("ph", e.target.value)} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">{t("form.soilType")}</Label>
              <Select value={form.soilType} onValueChange={(value) => set("soilType", value)}>
                <SelectTrigger className="h-11 rounded-xl" aria-label={t("form.soilType")}><SelectValue /></SelectTrigger>
                <SelectContent>{SOIL_TYPES.map((s) => <SelectItem key={s} value={s}>{t(`soil.${s}`)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="soil-moisture" className="text-xs font-semibold">{t("form.moisture")}</Label>
              <Input id="soil-moisture" type="number" inputMode="decimal" min={0} max={100} value={form.moisture} onChange={(e) => set("moisture", e.target.value)} className="h-11 rounded-xl" />
            </div>
          </div>
          <div className="mt-5 space-y-1.5 border-t pt-5">
            <Label className="text-xs font-semibold">{t("soilp.crop")}</Label>
            <Select value={crop} onValueChange={setCrop}>
              <SelectTrigger className="h-11 rounded-xl" aria-label={t("soilp.crop")}><SelectValue /></SelectTrigger>
              <SelectContent>{Object.keys(CROPS).map((id) => <SelectItem key={id} value={id}>{t(`crop.${id}`)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </form>

        {!soil || !reading ? (
          <div role="alert" className="flex items-start gap-3 rounded-3xl border border-dashed bg-card p-8 text-sm leading-6 text-muted-foreground">
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-accent-foreground" /> {t("soilp.invalid")}
          </div>
        ) : (
          <div className="min-w-0 space-y-6" aria-live="polite">
            <div className="grid gap-6 md:grid-cols-2">
              <article className="rounded-[28px] border bg-card p-6">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="eyebrow">{t("results.soilReading")}</p><h2 className="mt-1 font-display text-2xl font-semibold">{t(`soil.overall.${reading.overall}`)}</h2></div>
                  <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${reading.ph.tone === "good" ? "bg-secondary text-primary" : "bg-accent/35 text-accent-foreground"}`}>{t(`ph.${reading.ph.id}`)}</span>
                </div>
                <div className="mt-6 space-y-5">
                  {reading.nutrients.map((nutrient) => (
                    <div key={nutrient.key}>
                      <div className="mb-2 flex justify-between text-xs"><span className="font-semibold">{t(`feature.${nutrient.key}`)}</span><span className="text-muted-foreground">{nutrient.value} {t("unit.kgha")} · {t(`level.${nutrient.level}`)}</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className={`h-full rounded-full ${nutrient.level === "low" ? "bg-accent-foreground" : "bg-primary"}`} style={{ width: `${Math.min(100, Math.max(5, (nutrient.value / nutrient.datasetMax) * 100))}%` }} /></div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 space-y-1.5 border-t pt-4 text-xs leading-5 text-muted-foreground">
                  <p><span className="font-semibold text-foreground">pH {soil.ph}:</span> {t(`ph.${reading.ph.id}.note`)}</p>
                  {reading.notes.map((n, i) => <p key={`${n.k}-${i}`}>• {tm(n)}</p>)}
                  <p>{t("results.soilLevelNote")}</p>
                </div>
              </article>

              <article className="rounded-[28px] border bg-card p-6">
                <p className="eyebrow">{t("soilp.matches.eyebrow")}</p>
                <h2 className="mt-1 font-display text-2xl font-semibold">{t("soilp.matches.title")}</h2>
                <div className="mt-6 space-y-4">
                  {matches.map((m) => (
                    <button key={m.crop} type="button" onClick={() => setCrop(m.crop)} aria-pressed={crop === m.crop} className={`block w-full rounded-2xl px-3 py-2 text-left transition-colors hover:bg-secondary/50 ${crop === m.crop ? "bg-secondary/60" : ""}`}>
                      <Meter label={t(`crop.${m.crop}`)} value={m.score} />
                    </button>
                  ))}
                </div>
                <p className="mt-5 border-t pt-4 text-xs leading-5 text-muted-foreground">{t("soilp.matches.note")}</p>
              </article>
            </div>

            {fit && profile && (
              <article className="rounded-[28px] border bg-card p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display text-2xl font-semibold">{t("soilp.fit.title", { crop: cropLabel })}</h2>
                  <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${fit.verdict === "suitable" ? "bg-secondary text-primary" : fit.verdict === "manageable" ? "bg-accent/35 text-accent-foreground" : "bg-destructive/10 text-destructive"}`}>{t(`soil.verdict.${fit.verdict}`, { crop: cropLabel })}</span>
                  <span className="text-xs text-muted-foreground">{t("soil.score", { score: fit.score })}</span>
                </div>
                <div className="mt-5 overflow-x-auto rounded-2xl border">
                  <table className="w-full min-w-[420px] text-left text-sm">
                    <thead className="bg-secondary/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                      <tr><th className="px-4 py-3">{t("soil.col.reading")}</th><th className="px-4 py-3">{t("soil.col.yours")}</th><th className="px-4 py-3">{t("soil.col.usual", { crop: cropLabel })}</th><th className="px-4 py-3">{t("soil.col.status")}</th></tr>
                    </thead>
                    <tbody>
                      {fit.nutrients.map((n) => (
                        <tr key={n.key} className="border-t"><td className="px-4 py-3 font-semibold">{t(`feature.${n.key}`)}</td><td className="px-4 py-3">{n.value} {t("unit.kgha")}</td><td className="px-4 py-3">{Math.round(n.lo)}–{Math.round(n.hi)}</td><td className="px-4 py-3"><span className={n.status === "ok" ? "text-primary" : "text-accent-foreground"}>{t(`soil.status.${n.status}`)}</span></td></tr>
                      ))}
                      <tr className="border-t"><td className="px-4 py-3 font-semibold">{t("feature.ph")}</td><td className="px-4 py-3">{fit.ph.value}</td><td className="px-4 py-3">{fit.ph.lo.toFixed(1)}–{fit.ph.hi.toFixed(1)}</td><td className="px-4 py-3"><span className={fit.ph.status === "ok" ? "text-primary" : "text-accent-foreground"}>{t(`soil.status.${fit.ph.status}`)}</span></td></tr>
                      <tr className="border-t"><td className="px-4 py-3 font-semibold">{t("form.soilType")}</td><td className="px-4 py-3">{t(`soil.${soil.soilType}`)}</td><td className="px-4 py-3">{(CROPS[crop]?.soils ?? []).map((s) => t(`soil.${s}`)).join(", ")}</td><td className="px-4 py-3">{fit.soilTypeMatch === null ? t("common.notGiven") : <span className={fit.soilTypeMatch ? "text-primary" : "text-accent-foreground"}>{fit.soilTypeMatch ? t("soil.status.ok") : t("soil.typeMismatch")}</span>}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div className="mt-6 grid gap-6 md:grid-cols-3">
                  <MsgList title={t("soil.improve")} items={fit.improvements} />
                  <MsgList title={t("soil.prepare")} items={fit.preparation} />
                  <MsgList title={t("soil.water")} items={fit.water} />
                </div>
                <p className="mt-5 border-t pt-4 text-[11px] leading-4 text-muted-foreground">{t("soil.note")}</p>
              </article>
            )}

            <Link to="/crop-recommendation" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              {t("soilp.next")} <ArrowRight className="size-4" />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
