import { Check, CircleAlert, Info } from "lucide-react";
import { CROPS } from "@/lib/agri/crops";
import { FEATURE_LABELS } from "@/lib/agri/limits";
import { FEATURE_KEYS, SCORE_KEYS } from "@/lib/agri/types";
import metrics from "@/lib/ml/model-metrics.json";
import { inr, useI18n } from "@/lib/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Meter, MsgList, RiskBadge, Tag, type RankedCrop } from "./shared";

const importance = metrics.feature_importance as Record<string, number>;

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-secondary/40 p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1.5 text-sm font-semibold leading-5">{children}</div>
    </div>
  );
}

export function CropDetail({ crop, inferenceMode }: { crop: RankedCrop; inferenceMode: "remote" | "fallback" | "builtin" }) {
  const { t, tm } = useI18n();
  const info = CROPS[crop.crop];
  const name = t(`crop.${crop.crop}`);
  const maxDelta = Math.max(1, ...crop.contributions.map((c) => Math.abs(c.delta)));
  const tabs = ["why", "region", "weather", "soil", "market"] as const;

  return (
    <div className="animate-rise rounded-[28px] border bg-card p-5 sm:p-7" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t("detail.eyebrow")}</p>
          <h4 className="mt-1 font-display text-3xl font-semibold">{name}</h4>
        </div>
        {info && <p className="text-xs text-muted-foreground">{t(`season.${crop.crop}`)} · {t(`duration.${crop.crop}`)}</p>}
      </div>

      <Tabs defaultValue="why" className="mt-5">
        <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl bg-secondary/50 p-1">
          {tabs.map((tab) => <TabsTrigger key={tab} value={tab} className="shrink-0 rounded-xl px-4 py-2 text-xs sm:text-sm">{t(`detail.tab.${tab}`)}</TabsTrigger>)}
        </TabsList>

        <TabsContent value="why" className="mt-6 space-y-7">
          <div className="space-y-2 text-sm leading-6 text-muted-foreground">{crop.explanation.map((m, i) => <p key={`${m.k}-${i}`}>{tm(m)}</p>)}</div>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {SCORE_KEYS.map((key) => <Meter key={key} label={t(`score.${key}`)} value={crop.scores[key]} />)}
          </div>
          {crop.combined.missing.length > 0 && (
            <p className="flex gap-2 rounded-2xl bg-accent/20 p-4 text-xs leading-5 text-accent-foreground"><Info className="mt-0.5 size-4 shrink-0" />{t("detail.missing", { layers: crop.combined.missing.map((k) => `@score.${k}`).join(",") })}</p>
          )}
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold">{t("explain.local.title", { crop: name })}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("explain.local.note")}</p>
              <ul className="mt-4 space-y-3">
                {crop.contributions.map((c) => (
                  <li key={c.feature} className="text-xs">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">{t(`feature.${c.feature}`)} <span className="font-normal text-muted-foreground">{c.value}{FEATURE_LABELS[c.feature].unit ? ` ${FEATURE_LABELS[c.feature].unit}` : ""}</span></span>
                      <span className={c.delta > 0 ? "font-semibold text-primary" : c.delta < 0 ? "font-semibold text-destructive" : "text-muted-foreground"}>{c.delta > 0 ? "+" : ""}{c.delta} {t("explain.points")}</span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-px">
                      <div className="flex h-2 justify-end overflow-hidden rounded-l-full bg-secondary">{c.delta < 0 && <div className="h-full bg-destructive/70" style={{ width: `${(Math.abs(c.delta) / maxDelta) * 100}%` }} />}</div>
                      <div className="h-2 overflow-hidden rounded-r-full bg-secondary">{c.delta > 0 && <div className="h-full bg-primary" style={{ width: `${(c.delta / maxDelta) * 100}%` }} />}</div>
                    </div>
                  </li>
                ))}
              </ul>
              {crop.contributions.length === 0 && <p className="mt-3 text-xs text-muted-foreground">{t("common.noData")}</p>}
            </div>
            <div>
              <p className="text-sm font-semibold">{t("explain.global.title")}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("explain.global.note", { trees: metrics.n_estimators, rows: metrics.dataset.rows_used.toLocaleString("en-IN") })}</p>
              <ul className="mt-4 space-y-3">
                {[...FEATURE_KEYS].sort((a, b) => (importance[b] ?? 0) - (importance[a] ?? 0)).map((key) => (
                  <li key={key} className="text-xs">
                    <div className="flex justify-between"><span className="font-semibold">{t(`feature.${key}`)}</span><span className="text-muted-foreground">{((importance[key] ?? 0) * 100).toFixed(1)}%</span></div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-chart-3" style={{ width: `${((importance[key] ?? 0) / 0.25) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <MsgList title={t("detail.strengths")} items={crop.benefits} tone="good" icon={<Check className="size-4" />} />
            <MsgList title={t("detail.consider")} items={crop.risks} tone="warn" icon={<CircleAlert className="size-4" />} />
          </div>
          <p className="text-[11px] leading-4 text-muted-foreground">{t(`inference.${inferenceMode}`)}</p>
        </TabsContent>

        <TabsContent value="region" className="mt-6 space-y-6">
          {crop.geo && crop.geo.score !== null ? (
            <>
              <p className="text-sm leading-6 text-muted-foreground">{tm(crop.geo.summary)}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Fact label={t("geo.score")}>{crop.geo.score}%</Fact>
                <Fact label={t("geo.season")}>{crop.geo.seasonMonths.length === 12 ? t("geo.allYear") : `${t(`month.${crop.geo.seasonMonths[0] ?? 1}`)} – ${t(`month.${crop.geo.seasonMonths.at(-1) ?? 1}`)}`}</Fact>
                <Fact label={t("geo.seasonClimate")}>{crop.geo.seasonTemp !== null && crop.geo.seasonRain !== null ? `${crop.geo.seasonTemp} °C · ${crop.geo.seasonRain} ${t("unit.mm")}` : t("common.noData")}</Fact>
                <Fact label={t("geo.elevation")}>{crop.geo.elevation !== null ? `${crop.geo.elevation} m` : t("common.noData")}</Fact>
              </div>
              <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                {(["pattern", "temperature", "water", "elevation", "soil"] as const).filter((key) => key !== "elevation" || info?.elevation).map((key) => <Meter key={key} label={t(`geo.part.${key}`)} value={crop.geo?.parts[key] ?? null} />)}
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <MsgList title={t("geo.advantages")} items={crop.geo.advantages} tone="good" icon={<Check className="size-4" />} />
                <MsgList title={t("geo.limitations")} items={crop.geo.limitations} tone="warn" icon={<CircleAlert className="size-4" />} />
              </div>
              <MsgList title={t("geo.missing")} items={crop.geo.missing} />
            </>
          ) : (
            <MsgList title={t("geo.unavailable")} items={crop.geo?.missing ?? []} />
          )}
          <p className="text-[11px] leading-4 text-muted-foreground">{t("geo.note")}</p>
        </TabsContent>

        <TabsContent value="weather" className="mt-6 space-y-6">
          {crop.weather ? (
            <>
              <div className="flex flex-wrap gap-2">
                <RiskBadge risk={crop.weather.drought} label={t("wx.label.drought")} />
                <RiskBadge risk={crop.weather.excessRain} label={t("wx.label.excess")} />
                <RiskBadge risk={crop.weather.heat} label={t("wx.label.heat")} />
                <RiskBadge risk={crop.weather.cold} label={t("wx.label.cold")} />
              </div>
              <div className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
                <Meter label={t("wx.score")} value={crop.weather.score} />
                <Meter label={t("wx.tempFit")} value={crop.weather.tempScore} />
                <Meter label={t("wx.rainFit")} value={crop.weather.rainScore} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {info && <Fact label={t("wx.tempNeed")}>{info.temp[1]}–{info.temp[2]} °C</Fact>}
                {info && <Fact label={t("wx.waterNeed")}>{info.waterMm[0]}–{info.waterMm[1]} {t("unit.mm")}</Fact>}
                <Fact label={t("wx.monthlyNeed")}>{crop.weather.monthlyNeed} {t("unit.mm")}</Fact>
              </div>
              <MsgList title={t("wx.why")} items={crop.weather.reasons} />
              <p className="rounded-2xl bg-secondary/40 p-4 text-sm leading-6"><strong>{t("wx.adviceTitle")}</strong> {tm(crop.weather.advice)} {tm(crop.weather.sowing)}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t("wx.unavailable")}</p>
          )}
          <p className="text-[11px] leading-4 text-muted-foreground">{t("wx.note")}</p>
        </TabsContent>

        <TabsContent value="soil" className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${crop.soil.verdict === "suitable" ? "bg-secondary text-primary" : crop.soil.verdict === "manageable" ? "bg-accent/35 text-accent-foreground" : "bg-destructive/10 text-destructive"}`}>{t(`soil.verdict.${crop.soil.verdict}`, { crop: name })}</span>
            <span className="text-xs text-muted-foreground">{t("soil.score", { score: crop.soil.score })}</span>
          </div>
          <div className="overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead className="bg-secondary/40 text-[11px] uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">{t("soil.col.reading")}</th><th className="px-4 py-3">{t("soil.col.yours")}</th><th className="px-4 py-3">{t("soil.col.usual", { crop: name })}</th><th className="px-4 py-3">{t("soil.col.status")}</th></tr></thead>
              <tbody>
                {crop.soil.nutrients.map((n) => (
                  <tr key={n.key} className="border-t"><td className="px-4 py-3 font-semibold">{t(`feature.${n.key}`)}</td><td className="px-4 py-3">{n.value} {t("unit.kgha")}</td><td className="px-4 py-3">{Math.round(n.lo)}–{Math.round(n.hi)}</td><td className="px-4 py-3"><span className={n.status === "ok" ? "text-primary" : "font-semibold text-accent-foreground"}>{t(`soil.status.${n.status}`)}</span></td></tr>
                ))}
                <tr className="border-t"><td className="px-4 py-3 font-semibold">{t("feature.ph")}</td><td className="px-4 py-3">{crop.soil.ph.value}</td><td className="px-4 py-3">{crop.soil.ph.lo.toFixed(1)}–{crop.soil.ph.hi.toFixed(1)}</td><td className="px-4 py-3"><span className={crop.soil.ph.status === "ok" ? "text-primary" : "font-semibold text-accent-foreground"}>{t(`soil.status.${crop.soil.ph.status}`)}</span></td></tr>
                <tr className="border-t"><td className="px-4 py-3 font-semibold">{t("form.soilType")}</td><td className="px-4 py-3" colSpan={2}>{info ? info.soils.map((s) => t(`soil.${s}`)).join(", ") : "—"}</td><td className="px-4 py-3">{crop.soil.soilTypeMatch === null ? t("common.notGiven") : crop.soil.soilTypeMatch ? <span className="text-primary">{t("soil.status.ok")}</span> : <span className="font-semibold text-accent-foreground">{t("soil.typeMismatch")}</span>}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <MsgList title={t("soil.improve")} items={crop.soil.improvements} />
            <MsgList title={t("soil.prepare")} items={crop.soil.preparation} />
            <MsgList title={t("soil.water")} items={crop.soil.water} />
          </div>
          <p className="text-[11px] leading-4 text-muted-foreground">{t("soil.note")}</p>
        </TabsContent>

        <TabsContent value="market" className="mt-6 space-y-6">
          {crop.market ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Fact label={t("mkt.current")}>{inr(crop.market.price)} / {t("unit.q")} <Tag kind={crop.market.source === "live" ? "live" : "sample"} />{crop.market.source === "live" && <span className="mt-1 block text-[11px] font-normal text-muted-foreground">{crop.market.liveDate ?? ""} · {t(crop.market.liveScope === "india" ? "mkt.scope.india" : "mkt.scope.state")}</span>}</Fact>
                <Fact label={t("mkt.forecast")}>{crop.market.forecast ? <>{inr(crop.market.forecast.price)} / {t("unit.q")} <Tag kind="estimate" /><span className="mt-1 block text-[11px] font-normal text-muted-foreground">{t(`mkt.forecast.${crop.market.forecast.basis}`, { points: crop.market.forecast.points, low: inr(crop.market.forecast.low), high: inr(crop.market.forecast.high) })}</span></> : <span className="font-normal text-muted-foreground">{t("mkt.forecast.none")}</span>}</Fact>
                <Fact label={t("mkt.trend")}>{crop.market.trendPct === null ? <span className="font-normal text-muted-foreground">{t("market.noHistory")}</span> : <>{crop.market.trendPct > 0 ? "+" : ""}{crop.market.trendPct}% <Tag kind="sample" /></>}</Fact>
                <Fact label={t("mkt.demand")}>{crop.market.demand ? <>{t(`demand.${crop.market.demand}`)} <Tag kind="sample" /></> : <span className="font-normal text-muted-foreground">{t("common.noData")}</span>}<span className="mt-1 block text-[11px] font-normal text-muted-foreground">{t("mkt.demandNote")}</span></Fact>
                <Fact label={t("mkt.availability")}>{crop.market.source === "live" ? <>{t("market.markets", { count: crop.market.liveMarkets ?? 0 })} <Tag kind="live" /></> : <span className="font-normal text-muted-foreground">{t("mkt.availability.none")}</span>}</Fact>
                <Fact label={t("mkt.bestMandi")}>{crop.market.bestMandi ? <>{crop.market.bestMandi.market}, {crop.market.bestMandi.district} · {inr(crop.market.bestMandi.price)} <Tag kind="live" /><span className="mt-1 block text-[11px] font-normal text-muted-foreground">{crop.market.bestMandiLocal ? t("mkt.bestMandi.local") : t("mkt.bestMandi.state")}</span></> : <span className="font-normal text-muted-foreground">{crop.market.liveScope === "india" ? t("mkt.bestMandi.noState") : t("mkt.bestMandi.none")}</span>}</Fact>
              </div>
              <div className="flex flex-wrap items-center gap-3"><RiskBadge risk={crop.market.risk} label={t("mkt.risk")} /></div>
              <MsgList items={crop.market.riskReasons} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t("mkt.none")}</p>
          )}
          <p className="text-[11px] leading-4 text-muted-foreground">{t("mkt.note")}</p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
