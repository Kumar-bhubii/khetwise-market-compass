import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { inr, useI18n } from "@/lib/i18n";
import { CHART_COLORS, Empty, Panel, RiskBadge, Tag, type RankedCrop } from "./shared";

const tooltipStyle = { borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)", fontSize: 12 };

export function MarketDashboard({ crops, status }: { crops: RankedCrop[]; status: "live" | "not-configured" | "unavailable" | "none" }) {
  const { t, lang } = useI18n();
  const priced = crops.filter((c) => c.market !== null);
  const locale = lang === "en" ? "en-IN" : `${lang}-IN`;
  const statusNote = status === "live" ? t("mktd.status.live") : status === "unavailable" ? t("mktd.status.down") : status === "none" ? t("mktd.status.none") : t("mktd.status.sample");

  if (priced.length === 0) {
    return (
      <Panel id="market-compare" eyebrow={t("mktd.eyebrow")} title={t("mktd.title")}>
        <Empty text={t("mktd.empty")} />
      </Panel>
    );
  }

  // Sample monthly series, indexed to the first month so crops with very different prices compare.
  const months = [...new Set(priced.flatMap((c) => c.market?.history.map((h) => h.month) ?? []))].sort();
  const series = months.map((month) => {
    const row: Record<string, string | number> = { month: new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(`${month}T00:00:00`)) };
    for (const c of priced) {
      const first = c.market?.history[0]?.price;
      const point = c.market?.history.find((h) => h.month === month);
      if (first && point) row[c.crop] = Math.round((point.price / first) * 1000) / 10;
    }
    return row;
  });
  const forecastRow: Record<string, string | number> = { month: t("mktd.next") };
  let hasSampleForecast = false;
  for (const c of priced) {
    const first = c.market?.history[0]?.price;
    const f = c.market?.forecast;
    if (first && f && f.basis === "sample") {
      forecastRow[c.crop] = Math.round((f.price / first) * 1000) / 10;
      hasSampleForecast = true;
    }
  }
  if (hasSampleForecast) series.push(forecastRow);

  const liveDays = [...new Set(priced.flatMap((c) => c.market?.liveHistory.map((p) => p.date) ?? []))].sort();
  const liveSeries = liveDays.map((date) => {
    const row: Record<string, string | number> = { date: date.slice(5) };
    for (const c of priced) {
      const point = c.market?.liveHistory.find((p) => p.date === date);
      if (point) row[c.crop] = point.price;
    }
    return row;
  });

  const bars = priced.map((c) => ({ name: t(`crop.${c.crop}`), now: c.market?.price ?? 0, next: c.market?.forecast?.price ?? null, live: c.market?.source === "live" }));

  return (
    <Panel id="market-compare" eyebrow={t("mktd.eyebrow")} title={t("mktd.title")} note={statusNote}>
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-secondary/40 px-4 py-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5"><Tag kind="live" /> {t("legend.live")}</span>
        <span className="flex items-center gap-1.5"><Tag kind="history" /> {t("legend.history")}</span>
        <span className="flex items-center gap-1.5"><Tag kind="estimate" /> {t("legend.estimate")}</span>
        <span className="flex items-center gap-1.5"><Tag kind="sample" /> {t("legend.sample")}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border bg-card p-5">
          <p className="text-sm font-semibold">{t("mktd.priceNow")}</p>
          <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("mktd.priceNowNote")}</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bars} margin={{ top: 5, right: 5, left: -5, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value) => inr(Number(value))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="now" name={t("mkt.current")} fill="var(--chart-1)" radius={[6, 6, 0, 0]}>
                  {bars.map((b) => <Cell key={b.name} fill={b.live ? "var(--chart-1)" : "var(--chart-5)"} />)}
                </Bar>
                <Bar dataKey="next" name={t("mkt.forecast")} fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border bg-card p-5">
          {liveSeries.length >= 2 ? (
            <>
              <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">{t("mktd.liveHistory")}</p><Tag kind="history" /></div>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("mktd.liveHistoryNote", { days: liveSeries.length })}</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={liveSeries} margin={{ top: 5, right: 5, left: -5, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(value) => inr(Number(value))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {priced.map((c, i) => <Line key={c.crop} type="monotone" dataKey={c.crop} name={t(`crop.${c.crop}`)} stroke={CHART_COLORS[i % CHART_COLORS.length] ?? "var(--chart-1)"} strokeWidth={2.5} dot={false} connectNulls />)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">{t("mktd.sampleTrend")}</p><Tag kind="sample" /></div>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("mktd.sampleTrendNote")}</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 5, right: 5, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} domain={["auto", "auto"]} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {priced.map((c, i) => <Line key={c.crop} type="monotone" dataKey={c.crop} name={t(`crop.${c.crop}`)} stroke={CHART_COLORS[i % CHART_COLORS.length] ?? "var(--chart-1)"} strokeWidth={2.5} dot={{ r: 2 }} connectNulls />)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-3xl border bg-card">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="bg-secondary/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>{["market.col.crop", "mkt.current", "mkt.trend", "mkt.forecast", "mkt.demand", "mkt.availability", "mkt.bestMandi", "mkt.risk"].map((k) => <th key={k} className="px-4 py-3 font-bold">{t(k)}</th>)}</tr>
          </thead>
          <tbody>
            {crops.map((c) => (
              <tr key={c.crop} className="border-t align-top">
                <td className="px-4 py-3 font-semibold">{t(`crop.${c.crop}`)}</td>
                {c.market ? (
                  <>
                    <td className="px-4 py-3"><span className="font-semibold">{inr(c.market.price)}</span> <Tag kind={c.market.source === "live" ? "live" : "sample"} />{c.market.liveScope === "india" && <span className="mt-1 block text-[10px] text-muted-foreground">{t("mkt.scope.india")}</span>}</td>
                    <td className="px-4 py-3">{c.market.trendPct === null ? "—" : <>{c.market.trendPct > 0 ? "+" : ""}{c.market.trendPct}% <Tag kind="sample" /></>}</td>
                    <td className="px-4 py-3">{c.market.forecast ? <>{inr(c.market.forecast.price)} <Tag kind="estimate" /></> : "—"}</td>
                    <td className="px-4 py-3">{c.market.demand ? <>{t(`demand.${c.market.demand}`)} <Tag kind="sample" /></> : "—"}</td>
                    <td className="px-4 py-3">{c.market.source === "live" ? t("market.markets", { count: c.market.liveMarkets ?? 0 }) : "—"}</td>
                    <td className="px-4 py-3">{c.market.bestMandi ? `${c.market.bestMandi.market} · ${inr(c.market.bestMandi.price)}` : "—"}</td>
                    <td className="px-4 py-3"><RiskBadge risk={c.market.risk} /></td>
                  </>
                ) : (
                  <td className="px-4 py-3 text-muted-foreground" colSpan={7}>{t("mkt.none")}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] leading-4 text-muted-foreground">{t("mkt.note")}</p>
    </Panel>
  );
}
