import { Languages } from "lucide-react";
import { LANGS, useI18n } from "@/lib/i18n";

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("lang.choose")} className="inline-flex items-center gap-0.5 rounded-full border bg-card p-1 text-xs font-semibold">
      <Languages className="ml-1.5 mr-0.5 hidden size-3.5 text-muted-foreground sm:block" aria-hidden="true" />
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          aria-pressed={lang === l.id}
          onClick={() => setLang(l.id)}
          className={`rounded-full px-2.5 py-1.5 transition-colors ${lang === l.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
