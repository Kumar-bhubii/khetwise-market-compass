import { Link } from "@tanstack/react-router";
import { Sprout } from "lucide-react";
import { Logo } from "@/components/agri/Logo";
import { useI18n } from "@/lib/i18n";
import { NAV_ITEMS } from "./nav";

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="border-t bg-secondary/30">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1.2fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-md text-xs leading-5 text-muted-foreground">{t("footer.note")}</p>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Sprout className="size-4 text-primary" /> {t("footer.tag")}
          </p>
        </div>
        <nav aria-label={t("footer.nav")} className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-3 md:grid-cols-2">
          {NAV_ITEMS.map((item) => (
            <Link key={item.to} to={item.to} className="text-muted-foreground transition-colors hover:text-primary">
              {t(item.label)}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-7xl px-5 py-5 text-center text-xs leading-5 text-muted-foreground sm:px-8">
          {t("footer.copyright")}
          <br />
          {t("footer.credit")}
        </p>
      </div>
    </footer>
  );
}
