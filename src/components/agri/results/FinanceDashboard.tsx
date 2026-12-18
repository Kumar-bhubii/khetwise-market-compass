import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RotateCcw } from "lucide-react";
import { computeFinance, SCENARIOS, type ScenarioKey } from "@/lib/agri/finance";
import { COST_KEYS, type FinanceDefaults } from "@/lib/agri/types";
import { inr, useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Empty, Panel, Tag, type RankedCrop } from "./shared";

const tooltipStyle = { borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)", fontSize: 12 };
const scenarioKeys = Object.keys(SCENARIOS) as ScenarioKey[];

interface Props {
  crops: RankedCrop[];
  onChange: (crop: string, next: FinanceDefaults) => void;
  onReset: (crop: string) => void;
}

function NumberField({ id, label, value, onChange, suffix }: { id: string; label: string; value: number | null; onChange: (value: number) => void; suffix: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-foreground/75">{label}</Label>
      <div className="relative">
        <Input id={id} type="number" inputMode="decimal" min={0} step="any" value={value ?? ""} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} className="h-10 rounded-xl bg-background pr-14" />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[10px] text-muted-foreground">{suffix}</span>
      </div>
    </div>
  );
}

export function FinanceDashboard({ crops, onChange, onReset }: Props) {
  const { t } = useI18n();
  const [scenario, setScenario] = useState<ScenarioKey>("expected");
  const [acres, setAcres] = useState(1);
  const [editing, setEditing] = useState(crops[0]?.crop ?? "");
  const priced = crops.filter((c) => c.finance.price !== null);
  const current = crops.find((c) => c.crop === editing) ?? crops[0];

  if (priced.length === 0 && !current) {
    return (
      <Panel id="profit" eyebrow={t("fin.eyebrow")} title={t("fin.title")}>
        <Empty text={t("fin.empty")} />
      </Panel>
    );
  }

  const rows = crops.map((c) => ({ crop: c, r: c.finance.price === null ? null : computeFinance(c.finance.yieldPerAcre, c.finance.price, c.finance.costs, scenario) }));
  const chart = rows.flatMap(({ crop, r }) => (r ? [{ name: t(`crop.${crop.crop}`), revenue: r.revenue * acres, cost: r.cost * acres, net: r.netProfit * acres }] : []));
  const best = rows.reduce<(typeof rows)[number] | null>((top, row) => (row.r && (!top?.r || row.r.netProfit > top.r.netProfit) ? row : top), null);

  return (
    <Panel
      id="profit"
      eyebrow={t("fin.eyebrow")}
      title={t("fin.title")}
      note={t("fin.note")}
      action={
        <div className="flex flex-wrap items-end gap-3">
          <div role="group" aria-label={t("fin.scenario")} className="inline-flex rounded-full border bg-card p-1 text-xs font-semibold">
            {scenarioKeys.map((key) => (
              <button key={key} type="button" aria-pressed={scenario === key} onClick={() => setScenario(key)} className={`rounded-full px-3 py-1.5 transition-colors ${scenario === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"}`}>
                {t(`fin.scenario.${key}`)}
              </button>
            ))}
          </div>
          <div className="w-28"><NumberField id="fin-acres" label={t("fin.area")} value={acres} onChange={(v) => setAcres(v > 0 ? v : 1)} suffix={t("unit.acre")} /></div>
        </div>
      }
    >
      <p className="mb-4 rounded-2xl bg-secondary/40 px-4 py-3 text-[11px] leading-5 text-muted-foreground">
        {t("fin.scenarioNote", { yieldPct: Math.round(SCENARIOS[scenario].yield * 100), pricePct: Math.round(SCENARIOS[scenario].price * 100) })}
      </p>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="rounded-3xl border bg-card p-5">
          <p className="text-sm font-semibold">{t("fin.chart", { acres })}</p>
          {chart.length > 0 ? (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 5, right: 5, left: 5, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => inr(Number(value))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.4} />
                  <Bar dataKey="revenue" name={t("fin.revenue")} fill="var(--chart-5)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="cost" name={t("fin.cost")} fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="net" name={t("fin.net")} fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="mt-4 text-xs text-muted-foreground">{t("fin.empty")}</p>
          )}
          {best?.r && <p className="mt-3 text-xs leading-5 text-muted-foreground">{t("fin.best", { crop: `@crop.${best.crop.crop}`, net: inr(best.r.netProfit * acres), scenario: `@fin.scenario.${scenario}` })}</p>}
        </div>

        {current && (
          <div className="rounded-3xl border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{t("fin.edit")}</p>
              <Tag kind="assumed" />
            </div>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t("fin.editNote")}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {crops.map((c) => (
                <button key={c.crop} type="button" aria-pressed={current.crop === c.crop} onClick={() => setEditing(c.crop)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${current.crop === c.crop ? "bg-primary text-primary-foreground" : "bg-secondary text-primary hover:bg-secondary/65"}`}>
                  {t(`crop.${c.crop}`)}
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <NumberField id="fin-yield" label={t("fin.yield")} value={current.finance.yieldPerAcre} onChange={(v) => onChange(current.crop, { ...current.finance, yieldPerAcre: v })} suffix={t("unit.qacre")} />
              <NumberField id="fin-price" label={t("fin.price")} value={current.finance.price} onChange={(v) => onChange(current.crop, { ...current.finance, price: v })} suffix={`₹/${t("unit.q")}`} />
              {COST_KEYS.map((key) => (
                <NumberField key={key} id={`fin-${key}`} label={t(`cost.${key}`)} value={current.finance.costs[key]} onChange={(v) => onChange(current.crop, { ...current.finance, costs: { ...current.finance.costs, [key]: v } })} suffix="₹" />
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-4 text-muted-foreground">
              {current.finance.price === null ? t("fin.noPrice") : current.finance.priceSource === "live" ? t("fin.priceLive") : t("fin.priceSample")}
              {current.finance.perennial ? ` ${t("fin.perennial")}` : ""}
            </p>
            <Button type="button" variant="ghost" size="sm" className="mt-2 rounded-full text-primary" onClick={() => onReset(current.crop)}><RotateCcw /> {t("fin.reset")}</Button>
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto rounded-3xl border bg-card">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="bg-secondary/40 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>{["market.col.crop", "fin.yieldCol", "fin.priceCol", "fin.revenue", "fin.cost", "fin.net", "fin.breakEven", "fin.roi"].map((k) => <th key={k} className="px-4 py-3 font-bold">{t(k)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(({ crop, r }) => (
              <tr key={crop.crop} className="border-t">
                <td className="px-4 py-3 font-semibold">{t(`crop.${crop.crop}`)}</td>
                {r ? (
                  <>
                    <td className="px-4 py-3">{r.yieldPerAcre} {t("unit.q")}</td>
                    <td className="px-4 py-3">{inr(r.price)}</td>
                    <td className="px-4 py-3">{inr(r.revenue * acres)}</td>
                    <td className="px-4 py-3">{inr(r.cost * acres)}</td>
                    <td className={`px-4 py-3 font-bold ${r.netProfit >= 0 ? "text-primary" : "text-destructive"}`}>{inr(r.netProfit * acres)}</td>
                    <td className="px-4 py-3">{r.breakEven === null ? "—" : `${inr(r.breakEven)} / ${t("unit.q")}`}</td>
                    <td className="px-4 py-3">{r.roi === null ? "—" : `${Math.round(r.roi * 100)}%`}</td>
                  </>
                ) : (
                  <td className="px-4 py-3 text-muted-foreground" colSpan={7}>{t("fin.noPrice")}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] leading-4 text-muted-foreground">{t("fin.disclaimer")}</p>
    </Panel>
  );
}
