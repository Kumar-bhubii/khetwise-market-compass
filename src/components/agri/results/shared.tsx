import type { ReactNode } from "react";
import { combine, type Combined } from "@/lib/agri/scoring";
import { profitScore } from "@/lib/agri/finance";
import type { CropResult, FinanceDefaults, Msg, Risk, Weights } from "@/lib/agri/types";
import { useI18n } from "@/lib/i18n";

export interface RankedCrop extends CropResult {
  combined: Combined;
}

/** Re-ranks the server's candidates with the farmer's own weights and profit inputs. */
export function rankWith(crops: CropResult[], weights: Weights, finance: Record<string, FinanceDefaults>): RankedCrop[] {
  return crops
    .map((crop) => {
      const own = finance[crop.crop] ?? crop.finance;
      const scores = { ...crop.scores, profit: profitScore(own) };
      return { ...crop, finance: own, scores, combined: combine(scores, weights) };
    })
    .sort((a, b) => b.combined.score - a.combined.score);
}

const RISK_CLASS: Record<Risk, string> = {
  low: "bg-secondary text-primary",
  moderate: "bg-accent/35 text-accent-foreground",
  high: "bg-destructive/10 text-destructive",
};

export function RiskBadge({ risk, label }: { risk: Risk | null; label?: string }) {
  const { t } = useI18n();
  if (!risk) return <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{t("common.noData")}</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${RISK_CLASS[risk]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {label ? `${label}: ` : ""}
      {t(`risk.${risk}`)}
    </span>
  );
}

export type TagKind = "live" | "sample" | "estimate" | "history" | "assumed" | "reference";
const TAG_CLASS: Record<TagKind, string> = {
  live: "bg-primary text-primary-foreground",
  history: "bg-secondary text-primary",
  estimate: "bg-accent/40 text-accent-foreground",
  sample: "bg-muted text-muted-foreground",
  assumed: "bg-muted text-muted-foreground",
  reference: "bg-muted text-muted-foreground",
};

/** Says what kind of number sits beside it: live, recorded history, an estimate or sample data. */
export function Tag({ kind }: { kind: TagKind }) {
  const { t } = useI18n();
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TAG_CLASS[kind]}`}>{t(`tag.${kind}`)}</span>;
}

export function Meter({ label, value }: { label: string; value: number | null }) {
  const { t } = useI18n();
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold">{label}</span>
        <span className="text-muted-foreground">{value === null ? t("common.noData") : `${Math.round(value)}/100`}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary" role="img" aria-label={`${label}: ${value === null ? t("common.noData") : Math.round(value)}`}>
        {value !== null && <div className={`animate-grow-x h-full rounded-full transition-[width] duration-500 ${value >= 70 ? "bg-primary" : value >= 45 ? "bg-chart-3" : "bg-accent-foreground"}`} style={{ width: `${Math.max(3, Math.min(100, value))}%` }} />}
      </div>
    </div>
  );
}

export function MsgList({ title, items, tone = "plain", icon }: { title?: string; items: Msg[]; tone?: "good" | "warn" | "plain"; icon?: ReactNode }) {
  const { tm } = useI18n();
  if (items.length === 0) return null;
  return (
    <div>
      {title && <p className={`mb-2 flex items-center gap-1.5 text-sm font-semibold ${tone === "good" ? "text-primary" : tone === "warn" ? "text-accent-foreground" : ""}`}>{icon}{title}</p>}
      <ul className="space-y-2 text-xs leading-5 text-muted-foreground">
        {items.map((item, i) => (
          <li key={`${item.k}-${i}`} className="flex gap-2"><span aria-hidden="true">•</span><span>{tm(item)}</span></li>
        ))}
      </ul>
    </div>
  );
}

export function Panel({ id, eyebrow, title, note, children, action }: { id?: string; eyebrow: string; title: string; note?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-24">
      <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-3xl">
          <p className="eyebrow">{eyebrow}</p>
          <h3 className="mt-2 font-display text-3xl font-semibold tracking-tight">{title}</h3>
          {note && <p className="mt-2 text-sm leading-6 text-muted-foreground">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="rounded-3xl border border-dashed bg-card p-8 text-center text-sm leading-6 text-muted-foreground">{text}</div>;
}

export const CHART_COLORS = ["var(--chart-1)", "var(--chart-4)", "var(--chart-3)", "var(--chart-2)", "var(--chart-5)"];
