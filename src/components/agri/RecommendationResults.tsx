import { useMemo, useState } from "react";
import { Bookmark, Check, CircleAlert, LoaderCircle, ShieldCheck, Sprout } from "lucide-react";
import { analyzeSoil } from "@/lib/agri/engine";
import { computeFinance } from "@/lib/agri/finance";
import { SCORE_KEYS, type FinanceDefaults, type RecommendationResult, type Weights } from "@/lib/agri/types";
import { inr, useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/layout/Motion";
import { useAuth } from "@/hooks/use-auth";
import { CropDetail } from "./results/CropDetail";
import { FinanceDashboard } from "./results/FinanceDashboard";
import { MarketDashboard } from "./results/MarketDashboard";
import { ReportButton } from "./results/Report";
import { WeatherDashboard } from "./results/WeatherDashboard";
import { WeightsPanel } from "./results/WeightsPanel";
import { rankWith } from "./results/shared";

interface RecommendationResultsProps {
  result: RecommendationResult;
  onSave: () => void;
  saving: boolean;
  saved: boolean;
}

function ScoreRing({ score, inverse = false, small = false }: { score: number; inverse?: boolean; small?: boolean }) {
  const rounded = Math.round(score);
  return (
    <div className={`relative grid shrink-0 place-items-center rounded-full ${small ? "size-16" : "size-24"} ${inverse ? "text-primary-foreground" : "text-primary"}`} style={{ background: `conic-gradient(currentColor ${rounded * 3.6}deg, color-mix(in oklch, currentColor 16%, transparent) 0deg)` }}>
      <div className={`grid place-items-center rounded-full ${small ? "size-[50px]" : "size-[76px]"} ${inverse ? "bg-primary" : "bg-card"}`}>
        <span className={`font-bold tracking-tight ${small ? "text-base" : "text-2xl"}`}><CountUp value={rounded} /></span>
      </div>
    </div>
  );
}

export function RecommendationResults({ result, onSave, saving, saved }: RecommendationResultsProps) {
  const { user } = useAuth();
  const { t, tm } = useI18n();
  const [weights, setWeights] = useState<Weights>(result.weights);
  const [finance, setFinance] = useState<Record<string, FinanceDefaults>>(() => Object.fromEntries(result.crops.map((c) => [c.crop, c.finance])));
  const [selected, setSelected] = useState<string | null>(null);
  const crops = useMemo(() => rankWith(result.crops, weights, finance), [result.crops, weights, finance]);
  const top = crops[0];
  const soil = analyzeSoil(result.input.soil);
  if (!top) {
    return (
      <section id="results" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-16 sm:px-8" aria-live="polite">
        <div className="rounded-3xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground">{t("results.none")}</div>
      </section>
    );
  }
  const current = crops.find((c) => c.crop === selected) ?? top;
  const location = [result.input.location.village, result.input.location.district, t(`state.${result.input.location.state}`)].filter(Boolean).join(", ");
  const topFinance = top.finance.price === null ? null : computeFinance(top.finance.yieldPerAcre, top.finance.price, top.finance.costs);
  const farmer = user ? user.name || user.email || null : null;

  return (
    <section id="results" className="animate-rise mx-auto max-w-7xl scroll-mt-24 px-5 py-16 sm:px-8 sm:py-20" aria-live="polite">
      <div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">{t("results.eyebrow")}</p>
          <h2 className="section-title mt-2">{t("results.title")}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{t("results.subtitle", { place: location })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ReportButton result={result} crops={crops} farmer={farmer} />
          <Button onClick={onSave} disabled={saving || saved} variant={saved ? "secondary" : "default"} className="h-11 shrink-0 rounded-full px-5">
            {saving ? <LoaderCircle className="animate-spin" /> : saved ? <Check /> : <Bookmark />}
            {saved ? t("results.saved") : user ? t("results.save") : t("results.signInSave")}
          </Button>
        </div>
      </div>

      {result.notices.length > 0 && (
        <div className="mb-6 rounded-2xl border border-accent/60 bg-accent/15 p-4" role="status">
          <p className="flex items-center gap-2 text-sm font-semibold text-accent-foreground"><CircleAlert className="size-4" /> {t("results.noticeTitle")}</p>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-foreground/80">{result.notices.map((n, i) => <li key={`${n.k}-${i}`}>• {tm(n)}</li>)}</ul>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <article className="relative overflow-hidden rounded-[28px] bg-primary p-7 text-primary-foreground sm:p-9">
          <div className="absolute -right-20 -top-24 size-72 rounded-full border-[48px] border-white/5" />
          <div className="relative flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold"><Sprout className="size-4" /> {t("results.best")}</span>
              <h3 className="mt-6 font-display text-5xl font-semibold tracking-[-0.04em] sm:text-6xl">{t(`crop.${top.crop}`)}</h3>
              <p className="mt-3 max-w-md text-sm leading-6 text-primary-foreground/70">{t(`benefit.${top.crop}`)}</p>
            </div>
            <div className="text-left sm:text-right"><ScoreRing score={top.combined.score} inverse /><p className="mt-2 text-center text-[11px] uppercase tracking-widest text-primary-foreground/60">{t("results.combined")}</p></div>
          </div>
          <div className="relative mt-8 grid grid-cols-3 gap-x-3 gap-y-5 border-t border-white/15 pt-6 sm:grid-cols-6">
            {SCORE_KEYS.map((key) => (
              <div key={key}>
                <p className="text-2xl font-semibold">{top.scores[key] === null ? "—" : Math.round(top.scores[key] ?? 0)}</p>
                <p className="mt-1 text-[11px] leading-4 text-primary-foreground/60">{t(`score.${key}.short`)}</p>
              </div>
            ))}
          </div>
          {top.market && (
            <div className="relative mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-white/10 px-5 py-4 text-sm">
              <span>{inr(top.market.price)}/{t("unit.q")}</span>
              {topFinance && <span>{t("results.net", { net: inr(topFinance.netProfit) })}</span>}
              <span className="text-xs text-primary-foreground/60">{top.market.source === "live" ? t("tag.live") : t("tag.sample")}</span>
            </div>
          )}
        </article>

        <div className="rounded-[28px] border bg-card p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3"><div><p className="eyebrow">{t("results.soilReading")}</p><h3 className="mt-1 font-display text-2xl font-semibold">{t(`soil.overall.${soil.overall}`)}</h3></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${soil.overall === "Balanced" ? "bg-secondary text-primary" : "bg-accent/35 text-accent-foreground"}`}>{t(`ph.${soil.ph.id}`)}</span></div>
          <div className="mt-6 space-y-5">
            {soil.nutrients.map((nutrient) => (
              <div key={nutrient.key}>
                <div className="mb-2 flex justify-between text-xs"><span className="font-semibold">{t(`feature.${nutrient.key}`)}</span><span className="text-muted-foreground">{nutrient.value} {t("unit.kgha")} · {t(`level.${nutrient.level}`)}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary"><div className={`h-full rounded-full ${nutrient.level === "low" ? "bg-accent-foreground" : "bg-primary"}`} style={{ width: `${Math.min(100, Math.max(5, (nutrient.value / nutrient.datasetMax) * 100))}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-1.5 border-t pt-4 text-xs leading-5 text-muted-foreground">
            <p><span className="font-semibold text-foreground">pH {result.input.soil.ph}:</span> {t(`ph.${soil.ph.id}.note`)}</p>
            {soil.notes.map((n, i) => <p key={`${n.k}-${i}`}>• {tm(n)}</p>)}
            <p>{t("results.soilLevelNote")}</p>
          </div>
        </div>
      </div>

      <div className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><h3 className="font-display text-2xl font-semibold">{t("results.topFive", { count: crops.length })}</h3><span className="text-xs text-muted-foreground">{t("results.tapCrop")}</span></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {crops.map((crop, index) => (
            <button
              key={crop.crop}
              type="button"
              aria-pressed={current.crop === crop.crop}
              onClick={() => setSelected(crop.crop)}
              className={`group rounded-3xl border bg-card p-4 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg ${current.crop === crop.crop ? "border-primary ring-3 ring-primary/15" : ""}`}
            >
              <div className="flex items-center gap-3">
                <ScoreRing score={crop.combined.score} small />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-muted-foreground">#{index + 1}</p>
                  <p className="truncate font-display text-xl font-semibold">{t(`crop.${crop.crop}`)}</p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-x-2 gap-y-2 text-[10px] text-muted-foreground">
                {SCORE_KEYS.map((key) => <div key={key}><dt className="truncate">{t(`score.${key}.short`)}</dt><dd className="text-sm font-semibold text-foreground">{crop.scores[key] === null ? "—" : Math.round(crop.scores[key] ?? 0)}</dd></div>)}
              </dl>
            </button>
          ))}
        </div>
        <WeightsPanel weights={weights} onChange={setWeights} />
        <div className="mt-6"><CropDetail key={current.crop} crop={current} inferenceMode={result.inference.mode} /></div>
      </div>

      <WeatherDashboard weather={result.weather} crops={crops} />
      <MarketDashboard crops={crops} status={result.marketStatus} />
      <FinanceDashboard
        crops={crops}
        onChange={(crop, next) => setFinance((all) => ({ ...all, [crop]: next }))}
        onReset={(crop) => {
          const original = result.crops.find((c) => c.crop === crop);
          if (original) setFinance((all) => ({ ...all, [crop]: original.finance }));
        }}
      />

      <div className="mt-10 flex items-start gap-3 rounded-2xl bg-secondary/40 p-5 text-xs leading-5 text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" /><p>{t(`inference.${result.inference.mode}`)} {t("results.disclaimer")}</p></div>
    </section>
  );
}
