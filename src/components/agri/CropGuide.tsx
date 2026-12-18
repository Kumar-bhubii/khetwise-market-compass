import { useMemo, useState } from "react";
import { CalendarDays, Droplets, MessageCircleQuestion, Search, Sprout, Thermometer, X } from "lucide-react";
import { CROPS, type CropInfo } from "@/lib/agri/crops";
import { findCrop } from "@/lib/agri/voice-parse";
import { useI18n } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { VoiceButton } from "@/components/agri/VoiceButton";

const categories = ["All", "Cereal", "Pulse", "Fruit", "Fibre", "Plantation"] as const;

export function CropGuide() {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("All");
  const [showAll, setShowAll] = useState(false);
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<{ text: string; crop: string | null } | null>(null);

  const crops = useMemo(
    () =>
      Object.entries(CROPS).filter(([id, crop]) => {
        const matchesCategory = category === "All" || crop.category === category;
        const haystack = `${crop.name} ${t(`crop.${id}`)} ${crop.season} ${t(`season.${id}`)} ${crop.soils.join(" ")} ${crop.soils.map((s) => t(`soil.${s}`)).join(" ")}`.toLowerCase();
        return matchesCategory && haystack.includes(query.toLowerCase());
      }),
    [category, query, t],
  );
  const visible = showAll || query || category !== "All" ? crops : crops.slice(0, 8);

  function ask(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setQuestion(clean);
    setAsked({ text: clean, crop: findCrop(clean, (id) => t(`crop.${id}`)) });
  }
  const answer = asked?.crop ? CROPS[asked.crop] : undefined;

  return (
    <section id="crop-guide" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 sm:px-8 sm:py-24">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="eyebrow">{t("guide.eyebrow")}</p>
          <h2 className="section-title mt-3">{t("guide.title")}</h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">{t("guide.subtitle")}</p>
        </div>
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("guide.search")} aria-label={t("guide.search")} className="h-12 rounded-full bg-card pl-11" />
        </div>
      </div>

      <div className="mt-8 rounded-3xl border bg-card p-5 sm:p-6">
        <p className="flex items-center gap-2 text-sm font-semibold"><MessageCircleQuestion className="size-4 text-primary" /> {t("ask.title")}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("ask.note")}</p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            ask(question);
          }}
        >
          <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t("ask.placeholder")} aria-label={t("ask.title")} className="h-11 rounded-xl" />
          <VoiceButton field={t("ask.field")} onText={ask} />
          <Button type="submit" className="h-11 shrink-0 rounded-xl px-5">{t("ask.button")}</Button>
        </form>
        {asked && (
          <div className="animate-rise mt-4 rounded-2xl bg-secondary/45 p-4 text-sm" aria-live="polite">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs text-muted-foreground">{t("voice.heard", { text: asked.text })}</p>
              <button type="button" onClick={() => setAsked(null)} aria-label={t("common.close")} className="text-muted-foreground hover:text-primary"><X className="size-4" /></button>
            </div>
            {answer && asked.crop ? (
              <div className="mt-2">
                <p className="font-display text-2xl font-semibold">{t(`crop.${asked.crop}`)}</p>
                <p className="mt-1 leading-6 text-muted-foreground">{t(`benefit.${asked.crop}`)}</p>
                <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div><dt className="font-semibold">{t("guide.season")}</dt><dd className="text-muted-foreground">{t(`season.${asked.crop}`)}</dd></div>
                  <div><dt className="font-semibold">{t("guide.water")}</dt><dd className="text-muted-foreground">{answer.waterMm[0]}–{answer.waterMm[1]} {t("unit.mm")}</dd></div>
                  <div><dt className="font-semibold">{t("guide.temp")}</dt><dd className="text-muted-foreground">{answer.temp[1]}–{answer.temp[2]} °C</dd></div>
                  <div><dt className="font-semibold">{t("guide.soils")}</dt><dd className="text-muted-foreground">{answer.soils.map((s) => t(`soil.${s}`)).join(", ")}</dd></div>
                  <div><dt className="font-semibold">{t("guide.duration")}</dt><dd className="text-muted-foreground">{t(`duration.${asked.crop}`)}</dd></div>
                  <div><dt className="font-semibold">{t("guide.yield")}</dt><dd className="text-muted-foreground">{answer.yieldQ} {t("unit.qha")}</dd></div>
                </dl>
                <p className="mt-3 text-[11px] text-muted-foreground">{t("guide.reference")}</p>
              </div>
            ) : (
              <p className="mt-2 text-muted-foreground">{t("ask.noCrop")}</p>
            )}
          </div>
        )}
      </div>

      <div className="mt-7 flex flex-wrap gap-2">
        {categories.map((item) => (
          <button key={item} onClick={() => setCategory(item)} aria-pressed={category === item} className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${category === item ? "bg-primary text-primary-foreground" : "bg-secondary text-primary hover:bg-secondary/65"}`}>
            {t(`category.${item}`)}
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visible.map(([id, crop]: [string, CropInfo]) => (
          <article key={id} className="group rounded-3xl border bg-card p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl">
            <div className="flex items-start justify-between">
              <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary transition-transform group-hover:rotate-3"><Sprout className="size-5" /></span>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">{t(`category.${crop.category}`)}</span>
            </div>
            <h3 className="mt-5 font-display text-2xl font-semibold">{t(`crop.${id}`)}</h3>
            <p className="mt-2 min-h-10 text-xs leading-5 text-muted-foreground">{t(`benefit.${id}`)}</p>
            <div className="mt-5 space-y-2.5 border-t pt-4 text-xs">
              <p className="flex items-center gap-2 text-muted-foreground"><CalendarDays className="size-4 shrink-0 text-primary" />{t(`season.${id}`)}</p>
              <p className="flex items-center gap-2 text-muted-foreground"><Droplets className="size-4 shrink-0 text-primary" />{t("guide.waterValue", { lo: crop.waterMm[0], hi: crop.waterMm[1] })}</p>
              <p className="flex items-center gap-2 text-muted-foreground"><Thermometer className="size-4 shrink-0 text-primary" />{crop.temp[1]}–{crop.temp[2]} °C</p>
            </div>
          </article>
        ))}
      </div>
      {crops.length === 0 && <div className="mt-8 rounded-3xl border border-dashed p-12 text-center text-sm text-muted-foreground">{t("guide.none")}</div>}
      {!showAll && !query && category === "All" && crops.length > 8 && (
        <div className="mt-8 text-center">
          <Button variant="outline" onClick={() => setShowAll(true)} className="rounded-full px-6">{t("guide.all")}</Button>
        </div>
      )}
    </section>
  );
}
