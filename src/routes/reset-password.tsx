import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/agri/Logo";
import { MIN_PASSWORD_LENGTH } from "@/components/auth/AuthDialog";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — AgriSmart" },
      { name: "description", content: "Set a new password for your AgriSmart account." },
      { property: "og:title", content: "Choose a new password — AgriSmart" },
      { property: "og:description", content: "Set a new password for your AgriSmart account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  // The emailed link signs the farmer in for the reset; without it there is nothing to change.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setReady(true);
    });
    void supabase.auth.getSession().then(({ data: current }) => setReady((known) => known ?? Boolean(current.session)));
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      toast.error(t("auth.passwordShort", { n: MIN_PASSWORD_LENGTH }));
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("reset.done"));
    await navigate({ to: "/" });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border bg-card p-7 shadow-sm">
        <Logo />
        <h1 className="mt-6 font-display text-2xl font-semibold">{t("reset.title")}</h1>
        {ready === false ? (
          <>
            <p role="alert" className="mt-2 leading-6 text-muted-foreground">{t("reset.invalid")}</p>
            <Button asChild className="mt-6 h-11 w-full rounded-xl"><Link to="/">{t("reset.home")}</Link></Button>
          </>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="mt-2 grid gap-4">
            <p className="leading-6 text-muted-foreground">{t("reset.subtitle", { n: MIN_PASSWORD_LENGTH })}</p>
            <div className="grid gap-1.5">
              <Label htmlFor="new-password">{t("reset.newPassword")}</Label>
              <Input id="new-password" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={128} className="h-11 rounded-xl" />
            </div>
            <Button type="submit" disabled={busy || !ready} aria-busy={busy} className="h-11 w-full rounded-xl">
              {busy && <LoaderCircle className="animate-spin" />} {t("reset.save")}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
