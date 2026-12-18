import { useEffect, useRef, useState } from "react";
import { Download, FileText, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { analyzeSoil } from "@/lib/agri/engine";
import { computeFinance } from "@/lib/agri/finance";
import { SCORE_KEYS, type RecommendationResult } from "@/lib/agri/types";
import { deliverFile, renderReportPdf } from "@/lib/report-pdf";
import { inr, useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import type { RankedCrop } from "./shared";

interface ReportProps {
  result: RecommendationResult;
  crops: RankedCrop[];
  farmer: string | null;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#e3e8dc] py-1.5 text-[12px]">
      <span className="text-[#5b6b5d]">{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}

function Block({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div data-pdf-block className="bg-white px-8 py-4">
      {title && <h2 className="mb-2 border-b-2 border-[#2f5d3a] pb-1 font-display text-[18px] font-semibold text-[#2f5d3a]">{title}</h2>}
      {children}
    </div>
  );
}

/** The printable report. Laid out at A4 width; every block is captured separately. */
function ReportDocument({ result, crops, farmer }: ReportProps) {
  const { t, tm, lang } = useI18n();
  const { location, soil, climate } = result.input;
  const reading = analyzeSoil(soil);
  const w = result.weather;
  const date = new Intl.DateTimeFormat(lang === "en" ? "en-IN" : `${lang}-IN`, { day: "numeric", month: "long", year: "numeric" }).format(new Date(result.generatedAt));
  const none = t("common.notGiven");

  return (
    <div className="bg-white text-[#1d2b20]" style={{ width: 794 }} lang={lang}>
      <div data-pdf-block className="bg-[#2f5d3a] px-8 py-6 text-white">
        <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#e9c46a]">AgriSmart</p>
        <h1 className="mt-1 font-display text-[28px] font-semibold leading-tight">{t("report.title")}</h1>
        <p className="mt-1 text-[12px] text-white/80">{t("report.generated", { date })}</p>
      </div>

      <Block title={t("report.farm")}>
        <div className="grid grid-cols-2 gap-x-8">
          <Row label={t("report.farmer")} value={farmer ?? none} />
          <Row label={t("form.farmName")} value={location.farmName || none} />
          <Row label={t("form.state")} value={t(`state.${location.state}`)} />
          <Row label={t("form.district")} value={location.district} />
          <Row label={t("form.village")} value={location.village || none} />
          <Row label={t("report.gps")} value={w ? `${w.latitude.toFixed(3)}, ${w.longitude.toFixed(3)}` : location.latitude !== null && location.longitude !== null ? `${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)}` : none} />
          <Row label={t("geo.elevation")} value={w?.elevation !== null && w?.elevation !== undefined ? `${Math.round(w.elevation)} m` : t("common.noData")} />
        </div>
      </Block>

      <Block title={t("report.soil")}>
        <div className="grid grid-cols-2 gap-x-8">
          <Row label={t("feature.N")} value={`${soil.N} ${t("unit.kgha")} · ${t(`level.${reading.nutrients[0]?.level ?? "moderate"}`)}`} />
          <Row label={t("feature.P")} value={`${soil.P} ${t("unit.kgha")} · ${t(`level.${reading.nutrients[1]?.level ?? "moderate"}`)}`} />
          <Row label={t("feature.K")} value={`${soil.K} ${t("unit.kgha")} · ${t(`level.${reading.nutrients[2]?.level ?? "moderate"}`)}`} />
          <Row label={t("feature.ph")} value={`${soil.ph} · ${t(`ph.${reading.ph.id}`)}`} />
          <Row label={t("form.soilType")} value={soil.soilType ? t(`soil.${soil.soilType}`) : none} />
          <Row label={t("report.moisture")} value={soil.moisture === null ? none : `${soil.moisture}%`} />
          <Row label={t("report.soilTemp")} value={soil.soilTemperature === null ? none : `${soil.soilTemperature} °C`} />
        </div>
        {reading.notes.length > 0 && <ul className="mt-2 space-y-0.5 text-[11px] text-[#5b6b5d]">{reading.notes.map((n, i) => <li key={i}>• {tm(n)}</li>)}</ul>}
      </Block>

      <Block title={t("report.weather")}>
        <div className="grid grid-cols-2 gap-x-8">
          <Row label={t("report.modelTemp")} value={`${climate.temperature} °C`} />
          <Row label={t("report.modelHumidity")} value={`${climate.humidity}%`} />
          <Row label={t("report.modelRain")} value={`${climate.rainfall} ${t("unit.mm")}`} />
          <Row label={t("report.climateSource")} value={climate.source === "live" ? t("form.climateLive") : t("report.typed")} />
          {w && <Row label={t("wxd.temp")} value={`${w.current.temperature} °C`} />}
          {w && <Row label={t("wxd.humidity")} value={`${w.current.humidity}%`} />}
          {w && <Row label={t("wxd.rain90")} value={w.rainfall90 === null ? t("common.noData") : `${w.rainfall90} ${t("unit.mm")}`} />}
          {w && <Row label={t("report.forecastRain")} value={`${Math.round(w.forecast.reduce((a, d) => a + (d.rain ?? 0), 0))} ${t("unit.mm")}`} />}
        </div>
        {!w && <p className="mt-2 text-[11px] text-[#5b6b5d]">{t("wxd.unavailable")}</p>}
        <p className="mt-2 text-[10px] text-[#5b6b5d]">{t("wx.note")}</p>
      </Block>

      <Block title={t("report.ranking")}>
        <table className="w-full text-left text-[11px]">
          <thead><tr className="bg-[#eef3e6] text-[10px] uppercase text-[#5b6b5d]"><th className="px-2 py-1.5">#</th><th className="px-2 py-1.5">{t("market.col.crop")}</th><th className="px-2 py-1.5">{t("report.final")}</th>{SCORE_KEYS.map((k) => <th key={k} className="px-2 py-1.5">{t(`score.${k}.short`)}</th>)}</tr></thead>
          <tbody>
            {crops.map((c, i) => (
              <tr key={c.crop} className="border-b border-[#e3e8dc]"><td className="px-2 py-1.5">{i + 1}</td><td className="px-2 py-1.5 font-semibold">{t(`crop.${c.crop}`)}</td><td className="px-2 py-1.5 font-bold text-[#2f5d3a]">{c.combined.score}</td>{SCORE_KEYS.map((k) => <td key={k} className="px-2 py-1.5">{c.scores[k] === null ? "—" : Math.round(c.scores[k] ?? 0)}</td>)}</tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[10px] leading-4 text-[#5b6b5d]">{t("report.rankingNote")}</p>
        {result.notices.length > 0 && <ul className="mt-2 space-y-0.5 text-[10px] text-[#8a5a16]">{result.notices.map((n, i) => <li key={i}>• {tm(n)}</li>)}</ul>}
      </Block>

      {crops.map((c, i) => {
        const fin = c.finance.price === null ? null : (["conservative", "expected", "best"] as const).map((s) => computeFinance(c.finance.yieldPerAcre, c.finance.price ?? 0, c.finance.costs, s));
        const expected = fin?.[1];
        return (
          <Block key={c.crop} title={`${i + 1}. ${t(`crop.${c.crop}`)} — ${c.combined.score}/100`}>
            <p className="text-[11px] leading-[1.5]">{c.explanation.map((m) => tm(m)).join(" ")}</p>
            <div className="mt-2 grid grid-cols-2 gap-x-8">
              <div>
                <p className="mt-1 text-[11px] font-bold text-[#2f5d3a]">{t("detail.tab.region")}</p>
                <Row label={t("geo.score")} value={c.geo?.score !== null && c.geo?.score !== undefined ? `${c.geo.score}%` : t("common.noData")} />
                {c.geo && <Row label={t("geo.season")} value={c.geo.seasonMonths.length === 12 ? t("geo.allYear") : `${t(`month.${c.geo.seasonMonths[0] ?? 1}`)} – ${t(`month.${c.geo.seasonMonths.at(-1) ?? 1}`)}`} />}
                <ul className="mt-1 space-y-0.5 text-[10px] leading-4 text-[#5b6b5d]">{[...(c.geo?.advantages ?? []), ...(c.geo?.limitations ?? [])].slice(0, 4).map((m, j) => <li key={j}>• {tm(m)}</li>)}</ul>
                <p className="mt-2 text-[11px] font-bold text-[#2f5d3a]">{t("detail.tab.weather")}</p>
                {c.weather ? (
                  <>
                    <Row label={t("wx.score")} value={`${c.weather.score}/100`} />
                    <Row label={t("wx.label.drought")} value={t(`risk.${c.weather.drought}`)} />
                    <Row label={t("wx.label.excess")} value={t(`risk.${c.weather.excessRain}`)} />
                    <Row label={t("wx.label.heat")} value={t(`risk.${c.weather.heat}`)} />
                    <p className="mt-1 text-[10px] leading-4 text-[#5b6b5d]">{tm(c.weather.advice)}</p>
                  </>
                ) : <p className="text-[10px] text-[#5b6b5d]">{t("wx.unavailable")}</p>}
              </div>
              <div>
                <p className="mt-1 text-[11px] font-bold text-[#2f5d3a]">{t("detail.tab.market")}</p>
                {c.market ? (
                  <>
                    <Row label={t("mkt.current")} value={`${inr(c.market.price)} / ${t("unit.q")} (${t(`tag.${c.market.source === "live" ? "live" : "sample"}`)})`} />
                    <Row label={t("mkt.forecast")} value={c.market.forecast ? `${inr(c.market.forecast.price)} (${t("tag.estimate")})` : t("common.noData")} />
                    <Row label={t("mkt.bestMandi")} value={c.market.bestMandi ? `${c.market.bestMandi.market} · ${inr(c.market.bestMandi.price)}` : t("common.noData")} />
                    <Row label={t("mkt.risk")} value={c.market.risk ? t(`risk.${c.market.risk}`) : t("common.noData")} />
                  </>
                ) : <p className="text-[10px] text-[#5b6b5d]">{t("mkt.none")}</p>}
                <p className="mt-2 text-[11px] font-bold text-[#2f5d3a]">{t("report.profit")}</p>
                {expected && fin ? (
                  <>
                    <Row label={t("fin.yieldCol")} value={`${expected.yieldPerAcre} ${t("unit.q")}`} />
                    <Row label={t("fin.revenue")} value={inr(expected.revenue)} />
                    <Row label={t("fin.cost")} value={inr(expected.cost)} />
                    <Row label={t("fin.net")} value={inr(expected.netProfit)} />
                    <Row label={t("fin.breakEven")} value={expected.breakEven === null ? "—" : `${inr(expected.breakEven)} / ${t("unit.q")}`} />
                    <Row label={t("report.range")} value={`${inr(fin[0]?.netProfit ?? 0)} – ${inr(fin[2]?.netProfit ?? 0)}`} />
                  </>
                ) : <p className="text-[10px] text-[#5b6b5d]">{t("fin.noPrice")}</p>}
              </div>
            </div>
            <p className="mt-2 text-[11px] font-bold text-[#2f5d3a]">{t("soil.improve")} · {t(`soil.verdict.${c.soil.verdict}`, { crop: t(`crop.${c.crop}`) })}</p>
            <ul className="mt-1 space-y-0.5 text-[10px] leading-4 text-[#5b6b5d]">{c.soil.improvements.map((m, j) => <li key={j}>• {tm(m)}</li>)}</ul>
          </Block>
        );
      })}

      <Block title={t("report.notes")}>
        <ul className="space-y-1 text-[10px] leading-4 text-[#5b6b5d]">
          <li>• {t(`inference.${result.inference.mode}`)}</li>
          <li>• {t("report.sources")}</li>
          <li>• {t("fin.disclaimer")}</li>
          <li>• {t("results.disclaimer")}</li>
        </ul>
      </Block>
    </div>
  );
}

/**
 * Two steps on purpose: the report is prepared first, then a tap downloads it. Browsers block a
 * download that starts long after the tap, and phones are the strictest.
 */
export function ReportButton(props: ReportProps) {
  const { t, lang } = useI18n();
  const [state, setState] = useState<"idle" | "preparing" | "ready">("idle");
  const [blob, setBlob] = useState<Blob | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // A prepared file is out of date as soon as the language, ranking or profit inputs change.
  useEffect(() => {
    setState("idle");
    setBlob(null);
  }, [lang, props.crops]);

  useEffect(() => {
    if (state !== "preparing") return;
    let cancelled = false;
    const node = ref.current;
    if (!node) return;
    renderReportPdf(node)
      .then((file) => {
        if (cancelled) return;
        setBlob(file);
        setState("ready");
        toast.success(t("report.ready"));
      })
      .catch((error: unknown) => {
        console.error("[report] could not build the PDF", error);
        if (cancelled) return;
        setState("idle");
        toast.error(t("report.failed"));
      });
    return () => {
      cancelled = true;
    };
    // t is stable per language; a language change resets the state above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const filename = `agrismart-report-${props.result.generatedAt.slice(0, 10)}.pdf`;
  return (
    <>
      {state === "ready" && blob ? (
        <Button type="button" onClick={() => void deliverFile(blob, filename)} variant="outline" className="h-11 shrink-0 rounded-full border-primary/30 px-5 text-primary">
          <Download /> {t("report.download")}
        </Button>
      ) : (
        <Button type="button" onClick={() => setState("preparing")} disabled={state === "preparing"} variant="outline" className="h-11 shrink-0 rounded-full border-primary/30 px-5 text-primary">
          {state === "preparing" ? <LoaderCircle className="animate-spin" /> : <FileText />} {state === "preparing" ? t("report.preparing") : t("report.prepare")}
        </Button>
      )}
      {state === "preparing" && (
        <div aria-hidden="true" className="pointer-events-none fixed top-0" style={{ left: -10000 }}>
          <div ref={ref}><ReportDocument {...props} /></div>
        </div>
      )}
    </>
  );
}
