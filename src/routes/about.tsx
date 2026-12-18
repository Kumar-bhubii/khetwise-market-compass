import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, BrainCircuit, CloudSun, Database, FlaskConical, IndianRupee, Languages, ListChecks, MonitorSmartphone } from "lucide-react";
import { TeamSection } from "@/components/agri/TeamSection";
import { CountUp, Reveal } from "@/components/layout/Motion";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { FEATURE_KEYS } from "@/lib/agri/types";
import metrics from "@/lib/ml/model-metrics.json";
import { useI18n } from "@/lib/i18n";

const TITLE = "About AgriSmart — the problem, the technology and the team";
const DESCRIPTION = "Why AgriSmart was built, how its Random Forest model, live weather and mandi prices fit together, the technology behind it and the team.";

export const Route = createFileRoute("/about")({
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
  component: About,
});

const SOURCES = [
  { id: "model", icon: BrainCircuit },
  { id: "weather", icon: CloudSun },
  { id: "mandi", icon: IndianRupee },
];
const TECH = [
  { id: "frontend", icon: MonitorSmartphone },
  { id: "backend", icon: Database },
  { id: "ml", icon: BrainCircuit },
  { id: "weather", icon: CloudSun },
  { id: "market", icon: IndianRupee },
  { id: "access", icon: Languages },
];
const INPUTS = [FlaskConical, CloudSun, IndianRupee];
const importance = metrics.feature_importance as Record<string, number>;
const topImportance = Math.max(...Object.values(importance));

function About() {
  const { t } = useI18n();
  const params = {
    rows: metrics.dataset.rows_used.toLocaleString("en-IN"),
    classes: metrics.dataset.classes,
    trees: metrics.n_estimators,
    test: metrics.dataset.test_rows,
    folds: metrics.cross_validation.folds,
  };
  return (
    <>
      <PageHeader eyebrow={t("nav.about")} title={t("about.title")} intro={t("about.intro")} />

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">{t("about.problem.eyebrow")}</p>
          <h2 className="section-title mt-3">{t("about.problem.title")}</h2>
        </Reveal>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n, index) => (
            <Reveal as="li" key={n} delay={index * 80} className="hover-lift rounded-3xl border bg-card p-6">
              <span className="font-display text-3xl font-semibold text-primary/35">0{n}</span>
              <h3 className="mt-3 font-display text-xl font-semibold">{t(`about.problem.${n}.title`)}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`about.problem.${n}.text`)}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="border-y bg-primary text-primary-foreground">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="eyebrow text-accent">{t("about.solution.eyebrow")}</p>
            <h2 className="section-title mt-3">{t("about.solution.title")}</h2>
          </Reveal>
          <Reveal className="mt-10 grid items-center gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <ul className="grid gap-3">
              {INPUTS.map((Icon, i) => (
                <li key={i} className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 text-sm font-semibold">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10"><Icon className="size-4" aria-hidden="true" /></span>
                  {t(`about.solution.in${i + 1}`)}
                </li>
              ))}
            </ul>
            <ArrowRight className="mx-auto hidden size-7 text-accent lg:block" aria-hidden="true" />
            <ArrowDown className="mx-auto size-7 text-accent lg:hidden" aria-hidden="true" />
            <div className="rounded-3xl bg-primary-foreground p-6 text-foreground">
              <BrainCircuit className="size-7 text-primary" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold">{t("about.solution.engine.title")}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("about.solution.engine.text", params)}</p>
            </div>
            <ArrowRight className="mx-auto hidden size-7 text-accent lg:block" aria-hidden="true" />
            <ArrowDown className="mx-auto size-7 text-accent lg:hidden" aria-hidden="true" />
            <div className="rounded-3xl bg-white/10 p-6">
              <ListChecks className="size-7 text-accent" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold">{t("about.solution.out.title")}</p>
              <p className="mt-2 text-sm leading-6 text-primary-foreground/75">{t("about.solution.out.text")}</p>
            </div>
          </Reveal>
          <Reveal className="mt-8">
            <Button asChild variant="secondary" className="rounded-full bg-white/10 text-primary-foreground hover:bg-white/15">
              <Link to="/how-it-works">{t("nav.how")} <ArrowRight /></Link>
            </Button>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">{t("about.tech.eyebrow")}</p>
          <h2 className="section-title mt-3">{t("about.tech.title")}</h2>
        </Reveal>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TECH.map((item, index) => (
            <Reveal as="li" key={item.id} delay={(index % 3) * 80} className="hover-lift rounded-3xl border bg-card p-6">
              <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary"><item.icon className="size-5" aria-hidden="true" /></span>
              <h3 className="mt-5 font-display text-xl font-semibold">{t(`about.tech.${item.id}.title`)}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`about.tech.${item.id}.text`, params)}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="border-y bg-secondary/30">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <p className="eyebrow">{t("about.model.eyebrow")}</p>
            <h2 className="section-title mt-3">{t("about.model.title")}</h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">{t("about.model.text", params)}</p>
            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 border-t pt-7 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">{t("about.model.trees")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold"><CountUp value={metrics.n_estimators} /></dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.samples")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold"><CountUp value={metrics.dataset.rows_used} /></dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.accuracy")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold"><CountUp value={metrics.test.accuracy * 100} decimals={1} suffix="%" /></dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("about.model.cv", params)}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold"><CountUp value={metrics.cross_validation.accuracy_mean * 100} decimals={1} suffix="%" /></dd>
              </div>
            </dl>
          </Reveal>
          <Reveal delay={100} className="rounded-3xl border bg-card p-6">
            <p className="text-sm font-semibold">{t("about.model.importance")}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("about.model.importanceNote")}</p>
            <ul className="mt-5 space-y-3.5">
              {[...FEATURE_KEYS].sort((a, b) => (importance[b] ?? 0) - (importance[a] ?? 0)).map((key) => {
                const share = importance[key] ?? 0;
                return (
                  <li key={key}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
                      <span className="font-semibold">{t(`feature.${key}`)}</span>
                      <span className="tabular-nums text-muted-foreground">{(share * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                      <div className="animate-grow-x h-full rounded-full bg-primary" style={{ width: `${(share / topImportance) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">{t("about.impact.eyebrow")}</p>
          <h2 className="section-title mt-3">{t("about.impact.title")}</h2>
        </Reveal>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n, index) => (
            <Reveal as="li" key={n} delay={index * 80} className="hover-lift rounded-3xl border bg-card p-6">
              <h3 className="font-display text-xl font-semibold">{t(`about.impact.${n}.title`)}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`about.impact.${n}.text`)}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="border-t">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">{t("about.sources.eyebrow")}</p>
            <h2 className="section-title mt-3">{t("about.sources.title")}</h2>
          </Reveal>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {SOURCES.map((source, index) => (
              <Reveal as="li" key={source.id} delay={index * 80} className="hover-lift rounded-3xl border bg-card p-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary"><source.icon className="size-5" aria-hidden="true" /></span>
                <h3 className="mt-5 font-display text-xl font-semibold">{t(`about.source.${source.id}.title`)}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`about.source.${source.id}.text`, params)}</p>
              </Reveal>
            ))}
          </ul>
          <p className="mt-8 max-w-3xl text-sm leading-6 text-muted-foreground">{t("about.disclaimer")}</p>
        </div>
      </section>
      <TeamSection />
    </>
  );
}
