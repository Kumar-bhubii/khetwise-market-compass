import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, CloudSun, ShieldCheck, Sprout, Wheat } from "lucide-react";
import { CountUp, Reveal } from "@/components/layout/Motion";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "@/components/layout/nav";
import { marketQueryOptions } from "@/lib/agri/market.query";
import { SCORE_KEYS } from "@/lib/agri/types";
import metrics from "@/lib/ml/model-metrics.json";
import { inr, useI18n } from "@/lib/i18n";

const TITLE = "AgriSmart — Find the right crop for your soil and season";
const DESCRIPTION =
  "AgriSmart ranks crops for your farm from your soil test, local weather and live mandi prices, with separate tools for soil, weather and market analysis.";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(marketQueryOptions),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
  errorComponent: LoadError,
  notFoundComponent: () => <p className="p-10 text-center text-sm text-muted-foreground">Page not found.</p>,
});

const FEATURES = NAV_ITEMS.filter((item) => item.to !== "/" && item.to !== "/about" && item.to !== "/how-it-works");

function LoadError({ reset }: { reset: () => void }) {
  const router = useRouter();
  const { t } = useI18n();
  return (
    <div className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div>
        <h1 className="font-display text-3xl font-semibold">{t("home.loadError")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("home.tryLater")}</p>
        <button
          onClick={() => {
            void router.invalidate();
            reset();
          }}
          className="mt-5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
        >
          {t("common.tryAgain")}
        </button>
      </div>
    </div>
  );
}

function Home() {
  const { t } = useI18n();
  const { data: market } = useSuspenseQuery(marketQueryOptions);
  // Only prices that came from the mandi feed are previewed; sample figures never appear here.
  const live = market.crops.filter((c) => c.source === "live").slice(0, 4);

  return (
    <>
      <section className="field-texture relative overflow-hidden border-b">
        {/* Decoration only: slow-drifting light and a few farm motifs behind the text. */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="animate-float absolute -left-24 top-10 size-72 rounded-full bg-accent/25 blur-3xl" style={{ animationDuration: "14s" }} />
          <div className="animate-float absolute -right-16 bottom-0 size-80 rounded-full bg-primary/15 blur-3xl" style={{ animationDuration: "18s", animationDelay: "-6s" }} />
          <Sprout className="animate-float absolute left-[46%] top-12 hidden size-9 text-primary/20 lg:block" style={{ animationDelay: "-2s" }} />
          <Wheat className="animate-float absolute bottom-10 left-[38%] hidden size-10 text-primary/15 lg:block" style={{ animationDuration: "9s", animationDelay: "-4s" }} />
          <CloudSun className="animate-float absolute right-6 top-6 hidden size-10 text-accent-foreground/20 lg:block" style={{ animationDuration: "8s" }} />
        </div>
        <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_minmax(0,460px)] lg:items-center lg:gap-16">
          <div>
            <p className="eyebrow animate-rise">{t("hero.eyebrow")}</p>
            <h1 style={{ animationDelay: "80ms" }} className="animate-rise mt-5 font-display text-5xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
              {t("hero.title.a")} <span className="pr-1 italic text-primary">{t("hero.title.b")}</span> {t("hero.title.c")}
            </h1>
            <p style={{ animationDelay: "160ms" }} className="animate-rise mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">{t("hero.subtitle")}</p>
            <div style={{ animationDelay: "240ms" }} className="animate-rise mt-8 flex flex-wrap gap-3">
              <Button asChild className="group h-12 rounded-full px-7 text-base transition-transform duration-300 hover:-translate-y-0.5 motion-reduce:transform-none">
                <Link to="/crop-recommendation">{t("home.start")} <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transform-none" /></Link>
              </Button>
              <Button asChild variant="outline" className="h-12 rounded-full border-primary/25 px-7 text-base text-primary hover:bg-secondary">
                <Link to="/how-it-works">{t("nav.how")}</Link>
              </Button>
            </div>
            <dl style={{ animationDelay: "320ms" }} className="animate-rise mt-10 grid max-w-lg grid-cols-3 gap-6 border-t pt-7">
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.crops")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold"><CountUp value={metrics.dataset.classes} /></dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.accuracy")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold"><CountUp value={metrics.test.accuracy * 100} decimals={1} suffix="%" /></dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.samples")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold"><CountUp value={metrics.dataset.rows_used} /></dd>
              </div>
            </dl>
          </div>

          <aside style={{ animationDelay: "200ms" }} className="animate-rise overflow-hidden rounded-[28px] border border-primary/10 bg-card shadow-[0_24px_80px_-32px_oklch(0.28_0.06_150_/_0.35)]">
            <div className="border-b bg-secondary/45 px-6 py-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">{t("home.preview.eyebrow")}</p>
              <h2 className="mt-1 font-display text-2xl font-semibold">{t("home.preview.title")}</h2>
            </div>
            <ol className="divide-y px-6">
              {SCORE_KEYS.map((key, index) => (
                <li key={key} className="flex gap-4 py-3.5">
                  <span className="font-display text-xl font-semibold text-primary/35">0{index + 1}</span>
                  <div>
                    <p className="text-sm font-semibold">{t(`score.${key}`)}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{t(`score.${key}.what`)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="border-t bg-secondary/25 px-6 py-4">
              <Link to="/crop-recommendation" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
                {t("home.preview.cta")} <ArrowRight className="size-4" />
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <p className="eyebrow">{t("home.tools.eyebrow")}</p>
          <h2 className="section-title mt-3">{t("home.tools.title")}</h2>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FEATURES.map((item, index) => (
            <Reveal as="li" key={item.to} delay={index * 70}>
              <Link to={item.to} className="group flex h-full flex-col rounded-3xl border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg motion-reduce:transform-none">
                <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary"><item.icon className="size-5" /></span>
                <h3 className="mt-5 font-display text-xl font-semibold">{t(item.label)}</h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{t(`home.card.${item.to.slice(1)}`)}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">{t("home.open")} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="border-y bg-secondary/30">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">{t("home.why.eyebrow")}</p>
            <h2 className="section-title mt-3">{t("home.why.title")}</h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">{t("home.why.text")}</p>
          </Reveal>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[1, 2, 3].map((n, index) => (
              <Reveal as="li" key={n} delay={index * 90} className="hover-lift rounded-3xl border bg-card p-6">
                <span className="font-display text-3xl font-semibold text-primary/35">0{n}</span>
                <h3 className="mt-3 font-display text-xl font-semibold">{t(`home.why.${n}.title`)}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`home.why.${n}.text`)}</p>
              </Reveal>
            ))}
          </ol>
          <Reveal className="mt-8">
            <Link to="/about" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              {t("home.why.more")} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </Reveal>
        </div>
      </section>

      {live.length > 0 && (
        <section className="bg-primary py-16 text-primary-foreground sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="eyebrow text-accent">{t("home.prices.eyebrow")}</p>
                <h2 className="section-title mt-3">{t("home.prices.title")}</h2>
              </div>
              <Button asChild variant="secondary" className="w-fit rounded-full bg-white/10 text-primary-foreground hover:bg-white/15">
                <Link to="/mandi-prices">{t("home.prices.all")} <ArrowRight /></Link>
              </Button>
            </div>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {live.map((crop, index) => (
                <Reveal as="li" key={crop.crop} delay={index * 70} className="rounded-3xl bg-primary-foreground p-5 text-foreground">
                  <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-primary"><span className="size-2 rounded-full bg-primary" /> {t("tag.live")}</p>
                  <p className="mt-3 font-display text-2xl font-semibold">{t(`crop.${crop.crop}`)}</p>
                  <p className="mt-1 text-lg font-semibold">{inr(crop.price)}<span className="text-xs font-normal text-muted-foreground"> / {t("unit.q")}</span></p>
                  {crop.liveMarkets !== null && <p className="mt-1 text-xs text-muted-foreground">{t("market.markets", { count: crop.liveMarkets })}</p>}
                </Reveal>
              ))}
            </ul>
            <p className="mt-5 text-xs leading-5 text-primary-foreground/60">{t("home.prices.note")}</p>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <p className="flex max-w-3xl items-start gap-2 text-xs leading-5 text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          {t("hero.note")}
        </p>
      </section>
    </>
  );
}
