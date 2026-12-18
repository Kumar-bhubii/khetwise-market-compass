import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Bookmark, ChevronDown, LogOut, Menu, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/agri/Logo";
import { LanguageSwitcher } from "@/components/agri/LanguageSwitcher";
import { useAuthDialog } from "@/components/auth/auth-dialog-context";
import { NAV_ITEMS } from "@/components/layout/nav";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";

export function SiteHeader() {
  const { user, loading } = useAuth();
  const { setOpen: setAuthOpen } = useAuthDialog();
  const [menuOpen, setMenuOpen] = useState(false);
  const { t, lang } = useI18n();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // The pill behind the open page slides to its link instead of jumping.
  const navRef = useRef<HTMLDivElement | null>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  useEffect(() => {
    const place = () => {
      const active = navRef.current?.querySelector<HTMLElement>('a[data-status="active"]');
      setPill(active ? { left: active.offsetLeft, width: active.offsetWidth } : null);
    };
    place();
    window.addEventListener("resize", place);
    void document.fonts?.ready.then(place);
    return () => window.removeEventListener("resize", place);
  }, [pathname, lang]);
  const name = user?.name || user?.email?.split("@")[0] || t("header.farmer");

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error(t("header.signOutFailed"));
    else toast.success(t("header.signedOut"));
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-5 sm:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {!loading && !user && (
            <Button onClick={() => setAuthOpen(true)} variant="outline" className="hidden rounded-full border-primary/25 px-5 text-primary hover:bg-secondary sm:inline-flex">
              <UserRound /> {t("auth.signIn")}
            </Button>
          )}
          {!loading && user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 max-w-44 rounded-full border-primary/25 px-2 text-primary sm:px-4">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-bold">{String(name).charAt(0).toUpperCase()}</span>
                  <span className="hidden truncate sm:inline">{String(name)}</span><ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl p-2">
                <DropdownMenuLabel>
                  <span className="block truncate text-sm">{String(name)}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">{user.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/crop-recommendation" hash="saved-history"><Bookmark /> {t("header.saved")}</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void signOut()}><LogOut /> {t("header.signOut")}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="ghost" size="icon" className="xl:hidden" onClick={() => setMenuOpen((open) => !open)} aria-label={t("header.toggle")} aria-expanded={menuOpen}>
            {menuOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      <nav className="hidden border-t border-border/60 xl:block" aria-label={t("header.nav")}>
        <div ref={navRef} className="relative mx-auto flex h-12 max-w-7xl items-center gap-1 px-5 sm:px-8">
          {pill && <span aria-hidden="true" className="absolute top-1.5 h-9 rounded-full bg-primary transition-[left,width] duration-300 ease-out motion-reduce:transition-none" style={{ left: pill.left, width: pill.width }} />}
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: true, includeSearch: false }}
              className="relative inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors duration-300 hover:bg-secondary/60 hover:text-primary"
              activeProps={{ className: `text-primary-foreground hover:bg-transparent hover:text-primary-foreground ${pill ? "" : "bg-primary"}` }}
            >
              <item.icon className="size-4" aria-hidden="true" /> {t(item.label)}
            </Link>
          ))}
        </div>
      </nav>

      {/* Always in the page so it can slide open and shut; inert while closed keeps it out of reach. */}
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none xl:hidden ${menuOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <nav inert={!menuOpen} className={`min-h-0 overflow-hidden bg-background px-5 transition-opacity duration-300 ${menuOpen ? "max-h-[calc(100vh-4rem)] overflow-y-auto border-t pb-5 pt-3 opacity-100" : "opacity-0"}`} aria-label={t("header.nav")}>
          <div className="grid gap-1 sm:grid-cols-2">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: true, includeSearch: false }}
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-3 font-medium text-foreground hover:bg-secondary"
                activeProps={{ className: "bg-secondary text-primary" }}
              >
                <item.icon className="size-5 text-primary" aria-hidden="true" /> {t(item.label)}
              </Link>
            ))}
          </div>
          {!user && (
            <Button
              onClick={() => {
                setMenuOpen(false);
                setAuthOpen(true);
              }}
              className="mt-3 w-full rounded-full sm:hidden"
            >
              {t("header.signInSave")}
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
