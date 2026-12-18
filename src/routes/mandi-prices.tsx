import { useEffect, useState } from "react";
import { createFileRoute, Link, stripSearchParams, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { z } from "zod";
import { FeedBadge, formatDay } from "@/components/agri/FeedBadge";
import { Empty } from "@/components/agri/results/shared";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { mandiQueryOptions } from "@/lib/agri/mandi.query";
import { COMMODITY } from "@/lib/agri/market-live";
import { findCrop } from "@/lib/agri/voice-parse";
import { inr, useI18n } from "@/lib/i18n";

const TITLE = "Live mandi prices — AgriSmart";
const DESCRIPTION = "Minimum, maximum and modal prices reported by mandis across India, from data.gov.in (AGMARKNET). Search by crop and filter by state and district.";

const searchSchema = z.object({
  state: z.string().default("").catch(""),
  district: z.string().default("").catch(""),
  q: z.string().default("").catch(""),
  sort: z.enum(["price-desc", "price-asc", "market"]).default("price-desc").catch("price-desc"),
  page: z.number().int().default(1).catch(1),
});

const ALL = "__all__";

export const Route = createFileRoute("/mandi-prices")({
  validateSearch: searchSchema,
  // Default values stay out of the address bar.
  search: { middlewares: [stripSearchParams({ state: "", district: "", q: "", sort: "price-desc", page: 1 })] },
  loaderDeps: ({ search }) => ({ state: search.state, district: search.district, q: search.q, sort: search.sort, page: Math.max(1, search.page) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(mandiQueryOptions(deps)),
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
  component: MandiPrices,
  errorComponent: MandiError,
  notFoundComponent: () => <p className="p-10 text-center text-sm text-muted-foreground">Page not found.</p>,
});

function MandiError({ reset }: { reset: () => void }) {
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

function price(value: number | null): string {
  return value === null ? "—" : inr(value);
}

function MandiPrices() {
  const { t, lang } = useI18n();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const page = Math.max(1, search.page);
  const { data } = useSuspenseQuery(mandiQueryOptions({ ...search, page }));
  const [text, setText] = useState(search.q);
  useEffect(() => setText(search.q), [search.q]);

  const pages = Math.max(1, Math.ceil(data.summary.records / data.pageSize));
  const oneCommodity = data.summary.commodities === 1 && data.summary.records > 1;
  const filtered = Boolean(search.state || search.district || search.q);

  function submit(value: string) {
    const clean = value.trim();
    // A crop typed in any of the app's languages is looked up under its name in the feed.
    const crop = clean ? findCrop(clean, (id) => t(`crop.${id}`)) : null;
    const q = (crop && COMMODITY[crop]?.[0]) || clean;
    void navigate({ search: (prev) => ({ ...prev, q, page: 1 }) });
  }

  return (
    <>
      <PageHeader eyebrow={t("nav.mandi")} title={t("mandi.title")} intro={t("mandi.intro")}>
        <div className="mt-6"><FeedBadge status={data.status} fetchedAt={data.fetchedAt} /></div>
        {data.status !== "live" && (
          <p role="status" className="mt-3 max-w-2xl rounded-2xl border border-accent/60 bg-accent/15 px-4 py-3 text-sm leading-6">
            {data.status === "cached"
              ? t(data.reason === "no-key" ? "mandi.cached.noKey" : "mandi.cached.unreachable")
              : t(data.reason === "no-key" ? "mandi.none.noKey" : "mandi.none.unreachable")}
          </p>
        )}
      </PageHeader>

      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        {data.day === null ? (
          <Empty text={t("mandi.empty")} />
        ) : (
          <>
            <div className="grid gap-3 rounded-3xl border bg-card p-5 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
              <form
                className="space-y-1.5"
                role="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  submit(text);
                }}
              >
                <Label htmlFor="mandi-q" className="text-xs font-semibold">{t("mandi.search")}</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input id="mandi-q" list="mandi-commodities" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("mandi.searchPh")} className="h-11 rounded-xl pl-9" />
                    <datalist id="mandi-commodities">{data.commodities.map((c) => <option key={c} value={c} />)}</datalist>
                  </div>
                  <Button type="submit" className="h-11 rounded-xl">{t("mandi.go")}</Button>
                </div>
              </form>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{t("form.state")}</Label>
                <Select value={search.state || ALL} onValueChange={(value) => void navigate({ search: (prev) => ({ ...prev, state: value === ALL ? "" : value, district: "", page: 1 }) })}>
                  <SelectTrigger className="h-11 rounded-xl" aria-label={t("form.state")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{t("mandi.allStates")}</SelectItem>
                    {data.states.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{t("form.district")}</Label>
                <Select disabled={!search.state} value={search.district || ALL} onValueChange={(value) => void navigate({ search: (prev) => ({ ...prev, district: value === ALL ? "" : value, page: 1 }) })}>
                  <SelectTrigger className="h-11 rounded-xl" aria-label={t("form.district")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{search.state ? t("mandi.allDistricts") : t("mandi.pickState")}</SelectItem>
                    {data.districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{t("mandi.sort")}</Label>
                <Select value={search.sort} onValueChange={(value) => void navigate({ search: (prev) => ({ ...prev, sort: value === "price-asc" || value === "market" ? value : "price-desc", page: 1 }) })}>
                  <SelectTrigger className="h-11 rounded-xl" aria-label={t("mandi.sort")}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="price-desc">{t("mandi.sort.high")}</SelectItem>
                    <SelectItem value="price-asc">{t("mandi.sort.low")}</SelectItem>
                    <SelectItem value="market">{t("mandi.sort.market")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-muted-foreground">
                {t("mandi.count", { records: data.summary.records.toLocaleString("en-IN"), markets: data.summary.markets.toLocaleString("en-IN"), day: formatDay(data.day, lang) })}
              </p>
              {filtered && (
                <Button asChild variant="ghost" size="sm" className="rounded-full text-primary">
                  <Link to="/mandi-prices"><X /> {t("mandi.clear")}</Link>
                </Button>
              )}
            </div>

            {oneCommodity && data.summary.min !== null && data.summary.max !== null && data.summary.avg !== null && (
              <div className="mt-4 rounded-3xl bg-primary p-5 text-primary-foreground sm:p-6">
                <p className="eyebrow text-accent">{t("mandi.compare.eyebrow")}</p>
                <h2 className="mt-1 font-display text-2xl font-semibold">{t("mandi.compare.title", { crop: data.rows[0]?.commodity ?? "", markets: data.summary.markets })}</h2>
                <dl className="mt-4 grid grid-cols-3 gap-4">
                  <div><dt className="text-xs text-primary-foreground/60">{t("mandi.compare.low")}</dt><dd className="mt-1 text-xl font-semibold sm:text-2xl">{inr(data.summary.min)}</dd></div>
                  <div><dt className="text-xs text-primary-foreground/60">{t("mandi.compare.avg")}</dt><dd className="mt-1 text-xl font-semibold sm:text-2xl">{inr(data.summary.avg)}</dd></div>
                  <div><dt className="text-xs text-primary-foreground/60">{t("mandi.compare.high")}</dt><dd className="mt-1 text-xl font-semibold sm:text-2xl">{inr(data.summary.max)}</dd></div>
                </dl>
                <p className="mt-3 text-xs text-primary-foreground/60">{t("mandi.compare.note")}</p>
              </div>
            )}

            {data.rows.length === 0 ? (
              <div className="mt-5"><Empty text={t("mandi.noMatch")} /></div>
            ) : (
              <>
                <div className="mt-5 hidden overflow-x-auto rounded-3xl border bg-card lg:block">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-secondary/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">{t("mandi.col.commodity")}</th>
                        <th className="px-4 py-3">{t("mandi.col.variety")}</th>
                        <th className="px-4 py-3">{t("mandi.col.market")}</th>
                        <th className="px-4 py-3">{t("form.district")}</th>
                        <th className="px-4 py-3">{t("form.state")}</th>
                        <th className="px-4 py-3">{t("mandi.col.date")}</th>
                        <th className="px-4 py-3 text-right">{t("mandi.col.min")}</th>
                        <th className="px-4 py-3 text-right">{t("mandi.col.max")}</th>
                        <th className="px-4 py-3 text-right">{t("mandi.col.modal")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((r, i) => (
                        <tr key={`${r.state}-${r.district}-${r.market}-${r.commodity}-${r.variety}-${i}`} className="border-t">
                          <td className="px-4 py-3 font-semibold">{r.commodity}</td>
                          <td className="px-4 py-3 text-muted-foreground">{r.variety || "—"}</td>
                          <td className="px-4 py-3">{r.market}</td>
                          <td className="px-4 py-3">{r.district}</td>
                          <td className="px-4 py-3">{r.state}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDay(r.arrivalDate, lang)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{price(r.minPrice)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{price(r.maxPrice)}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-primary">{inr(r.modalPrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:hidden">
                  {data.rows.map((r, i) => (
                    <li key={`${r.state}-${r.district}-${r.market}-${r.commodity}-${r.variety}-${i}`} className="rounded-3xl border bg-card p-5">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-display text-xl font-semibold">{r.commodity}</p>
                          <p className="truncate text-xs text-muted-foreground">{r.variety || "—"}</p>
                        </div>
                        <p className="shrink-0 text-right text-lg font-semibold text-primary">{inr(r.modalPrice)}<span className="block text-[10px] font-normal uppercase tracking-wide text-muted-foreground">{t("mandi.col.modal")}</span></p>
                      </div>
                      <p className="mt-3 text-sm">{r.market}</p>
                      <p className="text-xs text-muted-foreground">{r.district}, {r.state} · {formatDay(r.arrivalDate, lang)}</p>
                      <dl className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 text-sm">
                        <div><dt className="text-[11px] text-muted-foreground">{t("mandi.col.min")}</dt><dd className="font-semibold tabular-nums">{price(r.minPrice)}</dd></div>
                        <div><dt className="text-[11px] text-muted-foreground">{t("mandi.col.max")}</dt><dd className="font-semibold tabular-nums">{price(r.maxPrice)}</dd></div>
                      </dl>
                    </li>
                  ))}
                </ul>

                <nav className="mt-6 flex items-center justify-between gap-3" aria-label={t("mandi.pages")}>
                  <Button asChild={page > 1} variant="outline" disabled={page <= 1} className="rounded-full">
                    {page > 1 ? <Link to="/mandi-prices" search={(prev) => ({ ...prev, page: page - 1 })}><ChevronLeft /> {t("mandi.prev")}</Link> : <span><ChevronLeft /> {t("mandi.prev")}</span>}
                  </Button>
                  <span className="text-sm text-muted-foreground">{t("mandi.page", { page, pages })}</span>
                  <Button asChild={page < pages} variant="outline" disabled={page >= pages} className="rounded-full">
                    {page < pages ? <Link to="/mandi-prices" search={(prev) => ({ ...prev, page: page + 1 })}>{t("mandi.next")} <ChevronRight /></Link> : <span>{t("mandi.next")} <ChevronRight /></span>}
                  </Button>
                </nav>
              </>
            )}

            <div className="mt-8 flex flex-col justify-between gap-3 border-t pt-6 text-xs leading-5 text-muted-foreground sm:flex-row sm:items-center">
              <p className="max-w-3xl">{t("mandi.source")}</p>
              <Link to="/market-analysis" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">{t("mandi.toAnalysis")} <ArrowRight className="size-4" /></Link>
            </div>
          </>
        )}
      </section>
    </>
  );
}
