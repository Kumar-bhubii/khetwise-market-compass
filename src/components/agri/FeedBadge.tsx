import type { FeedStatus } from "@/lib/agri/market-live";
import { useI18n } from "@/lib/i18n";

const STYLE: Record<FeedStatus, string> = {
  live: "bg-primary text-primary-foreground",
  cached: "bg-accent/40 text-accent-foreground",
  unavailable: "bg-destructive/10 text-destructive",
};

/** IST on purpose: the same text on the server and in every browser. */
export function formatFetched(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang === "en" ? "en-IN" : `${lang}-IN`, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(iso));
}

export function formatDay(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang === "en" ? "en-IN" : `${lang}-IN`, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

/** Says whether the mandi figures beside it are live, an earlier stored copy, or missing. */
export function FeedBadge({ status, fetchedAt }: { status: FeedStatus; fetchedAt: string | null }) {
  const { t, lang } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide ${STYLE[status]}`}>
        <span className="size-2 rounded-full bg-current" aria-hidden="true" />
        {t(`feed.${status}`)}
      </span>
      <span className="text-sm text-muted-foreground">
        {fetchedAt ? t("feed.updated", { time: formatFetched(fetchedAt, lang) }) : t("feed.never")}
      </span>
    </div>
  );
}
