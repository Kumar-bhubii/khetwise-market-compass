import { createFileRoute, Link, stripSearchParams, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Info } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { z } from "zod";
import { FeedBadge, formatDay } from "@/components/agri/FeedBadge";
import { Empty, MsgList, Tag } from "@/components/agri/results/shared";
import { ClientOnlyChart } from "@/components/layout/ClientOnlyChart";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CROPS, INDIAN_STATES } from "@/lib/agri/crops";
import { ACRES_PER_HECTARE, computeFinance, defaultCosts } from "@/lib/agri/finance";
import type { getMarketAnalysis } from "@/lib/agri/mandi.functions";
import { marketAnalysisQueryOptions } from "@/lib/agri/mandi.query";
import { COMMODITY } from "@/lib/agri/market-live";
import { marketRisk } from "@/lib/agri/market-insight";
import { inr, useI18n } from "@/lib/i18n";

const TITLE = "Market analysis — AgriSmart";
const DESCRIPTION = "Compare live mandi prices across crops, see which markets pay most, the recorded price history and an estimated profit per acre.";

const searchSchema = z.object({
  state: z.string().default("").catch(""),
  crop: z.string().default("").catch(""),
});

const ALL = "__all__";
const tooltipStyle = { borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)", fontSize: 12 };

export const Route = createFileRoute("/market-analysis")({
  validateSearch: searchSchema,
  // Default values stay out of the address bar.
  search: { middlewares: [stripSearchParams({ state: "", crop: "" })] },
  loaderDeps: ({ search }) => ({ state: search.state }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(marketAnalysisQueryOptions(deps.state)),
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
  component: MarketAnalysis,
  errorComponent: AnalysisError,
  notFoundComponent: () => <p className="p-10 text-center text-sm text-muted-foreground">Page not found.</p>,
});

function AnalysisError({ reset }: { reset: () => void }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <div className="grid min-h-[50vh] place-items-center px-6 text-center">
      <div>
        <h1 className="font-display text-3xl font-semibold">{t("mandi.loadError")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("home.tryLater")}</p>
        <Button
          className="mt-5 rounded-full"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          {t("common.tryAgain")}
        </Button>
      </div>
    </div>
  );
}

function MarketAnalysis() {
  const { t, lang } = useI18n();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(marketAnalysisQueryOptions(search.state));
  const crops = [...data.crops].sort((a, b) => b.price - a.price);
  const current = crops.find((c) => c.crop === search.crop) ?? crops[0];
  const bars = crops.map((c) => ({ name: t(`crop.${c.crop}`), price: c.price }));

  return (
    <>
      <PageHeader eyebrow={t("nav.analysis")} title={t("ma.title")} intro={t("ma.intro")}>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <FeedBadge status={data.status} fetchedAt={data.fetchedAt} />
          <div className="w-full space-y-1.5 sm:w-64">
            <Label className="text-xs font-semibold">{t("form.state")}</Label>
            <Select value={search.state || ALL} onValueChange={(value) => void navigate({ search: (prev) => ({ ...prev, state: value === ALL ? "" : value }) })}>
              <SelectTrigger className="h-11 rounded-xl bg-card" aria-label={t("form.state")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("mandi.allStates")}</SelectItem>
                {INDIAN_STATES.map((s) => <SelectItem key={s} value={s}>{t(`state.${s}`)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </PageHeader>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        {!current ? (
          <Empty text={t(data.configured ? "ma.empty.unreachable" : "ma.empty.noKey")} />
        ) : (
          <>
            <article className="rounded-[28px] border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">{t("ma.compare.eyebrow")}</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold">{t("ma.compare.title")}</h2>
                </div>
                <Tag kind="live" />
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("ma.compare.note", { count: crops.length })}</p>
              <ClientOnlyChart className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bars} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={0} angle={-35} textAnchor="end" height={70} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => `₹${v.toLocaleString("en-IN")}`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${inr(v)} / ${t("unit.q")}`, t("mandi.col.modal")]} />
                    <Bar dataKey="price" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ClientOnlyChart>
            </article>

            <div className="mt-8">
              <p className="text-xs font-semibold text-muted-foreground">{t("ma.pick")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {crops.map((c) => (
                  <Link
                    key={c.crop}
                    to="/market-analysis"
                    search={(prev) => ({ ...prev, crop: c.crop })}
                    resetScroll={false}
                    aria-current={c.crop === current.crop ? "true" : undefined}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${c.crop === current.crop ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-primary"}`}
                  >
                    {t(`crop.${c.crop}`)}
                  </Link>
                ))}
              </div>
            </div>

            <CropAnalysis key={current.crop} crop={current} stateChosen={Boolean(search.state)} lang={lang} />

            <div className="mt-8 flex flex-col justify-between gap-3 border-t pt-6 text-xs leading-5 text-muted-foreground sm:flex-row sm:items-center">
              <p className="max-w-3xl">{t("mandi.source")}</p>
              <Link to="/mandi-prices" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">{t("home.prices.all")} <ArrowRight className="size-4" /></Link>
            </div>
          </>
        )}
      </section>
    </>
  );
}

type AnalysisCrop = Awaited<ReturnType<typeof getMarketAnalysis>>["crops"][number];

function CropAnalysis({ crop, stateChosen, lang }: { crop: AnalysisCrop; stateChosen: boolean; lang: string }) {
  const { t } = useI18n();
  const info = CROPS[crop.crop];
  const name = t(`crop.${crop.crop}`);
  const yieldPerAcre = info ? Math.round((info.yieldQ / ACRES_PER_HECTARE) * 10) / 10 : 0;
  const finance = yieldPerAcre > 0 ? computeFinance(yieldPerAcre, crop.price, defaultCosts(crop.crop)) : null;
  // Only what the live feed and this app's own record of it show; sample months play no part.
  const { reasons } = marketRisk({
    crop: crop.crop,
    price: crop.price,
    demand: null,
    trendPct: null,
    history: [],
    source: "live",
    referencePrice: crop.price,
    liveDate: crop.liveDate,
    liveMarkets: crop.liveMarkets,
    liveScope: crop.liveScope,
    liveMin: crop.liveMin,
    liveMax: crop.liveMax,
    liveHistory: crop.liveHistory,
    mandis: crop.mandis,
  });
  const best = crop.mandis[0];
  const premium = best && crop.price > 0 ? Math.round(((best.price - crop.price) / crop.price) * 100) : null;
  const history = crop.liveHistory.map((p) => ({ day: p.date.slice(5), price: p.price }));
  const firstDay = crop.liveHistory[0]?.date;
  const feedName = COMMODITY[crop.crop]?.[0];

  return (
    <div className="mt-6 space-y-6" aria-live="polite">
      <article className="rounded-[28px] bg-primary p-6 text-primary-foreground sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-4xl font-semibold tracking-tight">{name}</h2>
            <p className="mt-2 text-sm text-primary-foreground/70">
              {crop.liveScope === "india" && stateChosen ? t("ma.scope.india") : t("ma.scope.own")}
              {crop.liveDate ? ` · ${crop.liveDate}` : ""}
            </p>
          </div>
          {feedName && (
            <Button asChild variant="secondary" className="rounded-full bg-white/10 text-primary-foreground hover:bg-white/15">
              <Link to="/mandi-prices" search={{ q: feedName, state: "", district: "", sort: "price-desc", page: 1 }}>{t("ma.allRecords")} <ArrowRight /></Link>
            </Button>
          )}
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-5 border-t border-white/15 pt-6 sm:grid-cols-4">
          <div><dt className="text-xs text-primary-foreground/60">{t("ma.avg")}</dt><dd className="mt-1 text-2xl font-semibold">{inr(crop.price)}</dd></div>
          <div><dt className="text-xs text-primary-foreground/60">{t("mandi.compare.low")}</dt><dd className="mt-1 text-2xl font-semibold">{crop.liveMin === null ? "—" : inr(crop.liveMin)}</dd></div>
          <div><dt className="text-xs text-primary-foreground/60">{t("mandi.compare.high")}</dt><dd className="mt-1 text-2xl font-semibold">{crop.liveMax === null ? "—" : inr(crop.liveMax)}</dd></div>
          <div><dt className="text-xs text-primary-foreground/60">{t("ma.markets")}</dt><dd className="mt-1 text-2xl font-semibold">{crop.liveMarkets ?? "—"}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-primary-foreground/60">{t("ma.perQuintal")}</p>
      </article>

      <div className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-[28px] border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><h3 className="font-display text-xl font-semibold">{t("ma.mandis.title")}</h3><Tag kind="live" /></div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("ma.mandis.note")}</p>
          {crop.mandis.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-secondary/40 p-4 text-xs leading-5 text-muted-foreground">{t("ma.mandis.none")}</p>
          ) : (
            <ul className="mt-4 divide-y">
              {crop.mandis.map((m) => (
                <li key={`${m.district}-${m.market}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{m.market}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.district}{m.min !== null && m.max !== null ? ` · ${inr(m.min)}–${inr(m.max)}` : ""}</p>
                  </div>
                  <p className="shrink-0 text-right font-semibold tabular-nums text-primary">{inr(m.price)}</p>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rounded-[28px] border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><h3 className="font-display text-xl font-semibold">{t("ma.trend.title")}</h3><Tag kind="history" /></div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("ma.trend.note")}</p>
          {history.length >= 2 ? (
            <ClientOnlyChart className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={56} domain={["auto", "auto"]} tickFormatter={(v: number) => `₹${v.toLocaleString("en-IN")}`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${inr(v)} / ${t("unit.q")}`, t("ma.avg")]} />
                  <Line type="monotone" dataKey="price" stroke="var(--chart-1)" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </ClientOnlyChart>
          ) : (
            <p className="mt-5 rounded-2xl bg-secondary/40 p-4 text-xs leading-5 text-muted-foreground">
              {firstDay ? t("ma.trend.short", { day: formatDay(firstDay, lang) }) : t("ma.trend.none")}
            </p>
          )}
        </article>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-[28px] border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><h3 className="font-display text-xl font-semibold">{t("ma.profit.title")}</h3><Tag kind="estimate" /></div>
          {finance ? (
            <>
              <dl className="mt-4 divide-y text-sm">
                <div className="flex items-center justify-between gap-3 py-2.5"><dt className="flex items-center gap-2 text-muted-foreground">{t("ma.avg")} <Tag kind="live" /></dt><dd className="font-semibold tabular-nums">{inr(finance.price)}</dd></div>
                <div className="flex items-center justify-between gap-3 py-2.5"><dt className="flex items-center gap-2 text-muted-foreground">{t("fin.yieldCol")} <Tag kind="reference" /></dt><dd className="font-semibold tabular-nums">{finance.yieldPerAcre} {t("unit.qacre")}</dd></div>
                <div className="flex items-center justify-between gap-3 py-2.5"><dt className="text-muted-foreground">{t("fin.revenue")}</dt><dd className="font-semibold tabular-nums">{inr(finance.revenue)}</dd></div>
                <div className="flex items-center justify-between gap-3 py-2.5"><dt className="flex items-center gap-2 text-muted-foreground">{t("fin.cost")} <Tag kind="assumed" /></dt><dd className="font-semibold tabular-nums">{inr(finance.cost)}</dd></div>
                <div className="flex items-center justify-between gap-3 py-3"><dt className="font-semibold">{t("fin.net")}</dt><dd className={`text-xl font-semibold tabular-nums ${finance.netProfit >= 0 ? "text-primary" : "text-destructive"}`}>{inr(finance.netProfit)}</dd></div>
              </dl>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">{t("ma.profit.note")}</p>
              <Link to="/crop-recommendation" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">{t("ma.profit.cta")} <ArrowRight className="size-4" /></Link>
            </>
          ) : (
            <p className="mt-5 text-xs text-muted-foreground">{t("common.noData")}</p>
          )}
        </article>

        <article className="rounded-[28px] border bg-card p-5 sm:p-6">
          <h3 className="font-display text-xl font-semibold">{t("ma.insights.title")}</h3>
          <div className="mt-4 space-y-4">
            {best && premium !== null && premium > 0 && (
              <p className="text-sm leading-6">{t("ma.insights.best", { market: best.market, district: best.district, price: inr(best.price), pct: premium })}</p>
            )}
            <MsgList items={reasons} />
            <p className="flex items-start gap-2 rounded-2xl bg-secondary/40 p-4 text-xs leading-5 text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" /> {t("ma.demand")}
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
