import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BrainCircuit, CloudSun, FlaskConical, IndianRupee, ListChecks, MapPin, Mountain, TrendingUp, Trees } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/layout/Motion";
import { PageHeader } from "@/components/layout/PageHeader";
import { DEFAULT_WEIGHTS } from "@/lib/agri/scoring";
import metrics from "@/lib/ml/model-metrics.json";
import { useI18n } from "@/lib/i18n";

const TITLE = "How AgriSmart works — from soil test to ranked crops";
const DESCRIPTION = "The seven steps AgriSmart follows: farm details, soil readings, live weather, geography, the Random Forest model, mandi prices and the final crop ranking.";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HowItWorks,
});

const STEPS = [MapPin, FlaskConical, CloudSun, Mountain, BrainCircuit, IndianRupee, ListChecks];
const ROLES = [
  { id: "forest", icon: Trees },
  { id: "soil", icon: FlaskConical },
  { id: "weather", icon: CloudSun },
  { id: "geo", icon: Mountain },
  { id: "mandi", icon: IndianRupee },
  { id: "profit", icon: TrendingUp },
];

function HowItWorks() {
  const { t } = useI18n();
  const params = {
    rows: metrics.dataset.rows_used.toLocaleString("en-IN"),
    classes: metrics.dataset.classes,
    accuracy: (metrics.test.accuracy * 100).toFixed(1),
    ml: DEFAULT_WEIGHTS.ml,
    geo: DEFAULT_WEIGHTS.geo,
    rest: DEFAULT_WEIGHTS.weather,
  };
  return (
    <>
      <PageHeader eyebrow={t("how.eyebrow")} title={t("hiw.title")} intro={t("hiw.intro")} />

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <ol className="relative mx-auto max-w-3xl space-y-4 before:absolute before:bottom-6 before:left-[27px] before:top-6 before:w-px before:bg-border sm:before:left-[31px]">
          {STEPS.map((Icon, index) => (
            <Reveal as="li" key={index} delay={60} className="group relative flex gap-4 sm:gap-6">
              <span className="relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none sm:size-16">
                <Icon className="size-6" />
              </span>
              <div className="hover-lift min-w-0 flex-1 rounded-3xl border bg-card p-5 sm:p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">{t("hiw.step", { n: index + 1 })}</p>
                <h2 className="mt-1 font-display text-xl font-semibold sm:text-2xl">{t(`hiw.s${index + 1}.title`)}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`hiw.s${index + 1}.text`, params)}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="border-y bg-secondary/30">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <div className="max-w-2xl">
            <p className="eyebrow">{t("hiw.roles.eyebrow")}</p>
            <h2 className="section-title mt-3">{t("hiw.roles.title")}</h2>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROLES.map((role, index) => (
              <Reveal as="li" key={role.id} delay={(index % 3) * 80} className="hover-lift rounded-3xl border bg-card p-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary"><role.icon className="size-5" /></span>
                <h3 className="mt-5 font-display text-xl font-semibold">{t(`hiw.role.${role.id}.title`)}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`hiw.role.${role.id}.text`, params)}</p>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 text-center sm:px-8">
        <h2 className="font-display text-3xl font-semibold tracking-tight">{t("hiw.cta.title")}</h2>
        <Button asChild className="mt-6 h-12 rounded-full px-7 text-base">
          <Link to="/crop-recommendation">{t("home.start")} <ArrowRight /></Link>
        </Button>
      </section>
    </>
  );
}
