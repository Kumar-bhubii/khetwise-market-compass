import { createFileRoute } from "@tanstack/react-router";
import { BrainCircuit, CloudSun, IndianRupee } from "lucide-react";
import { TeamSection } from "@/components/agri/TeamSection";
import { PageHeader } from "@/components/layout/PageHeader";
import metrics from "@/lib/ml/model-metrics.json";
import { useI18n } from "@/lib/i18n";

const TITLE = "About AgriSmart — the team and the data behind it";
const DESCRIPTION = "Who built AgriSmart, why, and where its weather, mandi price and crop data come from.";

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

function About() {
  const { t } = useI18n();
  const params = { rows: metrics.dataset.rows_used.toLocaleString("en-IN"), classes: metrics.dataset.classes };
  return (
    <>
      <PageHeader eyebrow={t("nav.about")} title={t("about.title")} intro={t("about.intro")} />
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="max-w-2xl">
          <p className="eyebrow">{t("about.sources.eyebrow")}</p>
          <h2 className="section-title mt-3">{t("about.sources.title")}</h2>
        </div>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {SOURCES.map((source) => (
            <li key={source.id} className="rounded-3xl border bg-card p-6">
              <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary"><source.icon className="size-5" /></span>
              <h3 className="mt-5 font-display text-xl font-semibold">{t(`about.source.${source.id}.title`)}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{t(`about.source.${source.id}.text`, params)}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-3xl text-sm leading-6 text-muted-foreground">{t("about.disclaimer")}</p>
      </section>
      <TeamSection />
    </>
  );
}
