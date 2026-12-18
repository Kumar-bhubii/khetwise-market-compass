import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { DEFAULT_WEIGHTS } from "@/lib/agri/scoring";
import { SCORE_KEYS, type Weights } from "@/lib/agri/types";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

/** Lets the farmer decide how much each layer counts; the ranking updates at once. */
export function WeightsPanel({ weights, onChange }: { weights: Weights; onChange: (weights: Weights) => void }) {
  const { t } = useI18n();
  const total = SCORE_KEYS.reduce((sum, key) => sum + weights[key], 0);
  return (
    <details className="group mt-6 rounded-3xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold sm:px-6">
        <span className="flex items-center gap-2"><SlidersHorizontal className="size-4 text-primary" /> {t("weights.title")}</span>
        <span className="text-xs font-normal text-muted-foreground group-open:hidden">{t("weights.open")}</span>
      </summary>
      <div className="border-t px-5 py-5 sm:px-6">
        <p className="max-w-3xl text-xs leading-5 text-muted-foreground">{t("weights.note")}</p>
        <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {SCORE_KEYS.map((key) => (
            <div key={key}>
              <div className="mb-2 flex items-baseline justify-between text-xs">
                <label htmlFor={`weight-${key}`} className="font-semibold">{t(`score.${key}`)}</label>
                <span className="text-muted-foreground">{total > 0 ? Math.round((weights[key] / total) * 100) : 0}%</span>
              </div>
              <Slider id={`weight-${key}`} aria-label={t(`score.${key}`)} min={0} max={60} step={5} value={[weights[key]]} onValueChange={([value]) => onChange({ ...weights, [key]: value ?? 0 })} />
              <p className="mt-2 text-[11px] leading-4 text-muted-foreground">{t(`score.${key}.what`)}</p>
            </div>
          ))}
        </div>
        <Button type="button" variant="ghost" size="sm" className="mt-5 rounded-full text-primary" onClick={() => onChange(DEFAULT_WEIGHTS)}><RotateCcw /> {t("weights.reset")}</Button>
      </div>
    </details>
  );
}
