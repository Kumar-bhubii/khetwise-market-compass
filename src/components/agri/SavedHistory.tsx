import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bookmark, LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteRecommendation, listRecommendations } from "@/lib/farmer";
import type { RecommendationResult } from "@/lib/agri/types";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/lib/i18n";

export function SavedHistory({ onOpen }: { onOpen: (result: RecommendationResult) => void }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { t, lang } = useI18n();
  const saved = useQuery({ queryKey: ["recommendations", user?.id], queryFn: listRecommendations, enabled: !!user });
  const remove = useMutation({
    mutationFn: deleteRecommendation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      toast.success(t("saved.removed"));
    },
    onError: () => toast.error(t("saved.removeFailed")),
  });
  if (!user) return null;

  return (
    <section id="saved-history" className="scroll-mt-24 border-y bg-secondary/30 py-16">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex items-end justify-between gap-4"><div><p className="eyebrow">{t("saved.eyebrow")}</p><h2 className="section-title mt-2">{t("saved.title")}</h2></div><span className="rounded-full bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground">{t("saved.count", { count: saved.data?.length ?? 0 })}</span></div>
        {saved.isPending && <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="animate-spin" /> {t("saved.loading")}</div>}
        {saved.isError && <p className="mt-8 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{t("saved.loadFailed")}</p>}
        {saved.data && saved.data.length === 0 && <div className="mt-8 rounded-3xl border border-dashed bg-background p-8 text-center"><Bookmark className="mx-auto text-primary" /><p className="mt-3 font-semibold">{t("saved.empty")}</p><p className="mt-1 text-sm text-muted-foreground">{t("saved.emptyNote")}</p></div>}
        {saved.data && saved.data.length > 0 && (
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {saved.data.map((item) => (
              <article key={item.id} className="rounded-3xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3"><span className="rounded-full bg-secondary px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">{t("saved.best")}</span><Button size="icon" variant="ghost" className="size-8 text-muted-foreground hover:text-destructive" onClick={() => remove.mutate(item.id)} disabled={remove.isPending} aria-label={t("saved.delete", { crop: item.topCrop })}><Trash2 /></Button></div>
                <h3 className="mt-4 font-display text-3xl font-semibold">{item.result.crops[0] ? t(`crop.${item.result.crops[0].crop}`) : item.topCrop}</h3>
                <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{item.locationLabel}</p>
                <p className="mt-3 text-xs text-muted-foreground">{new Intl.DateTimeFormat(lang === "en" ? "en-IN" : `${lang}-IN`, { day: "numeric", month: "short", year: "numeric" }).format(new Date(item.createdAt))}</p>
                <Button variant="ghost" onClick={() => onOpen(item.result)} className="mt-4 px-0 text-primary hover:bg-transparent">{t("saved.view")} <ArrowRight /></Button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
