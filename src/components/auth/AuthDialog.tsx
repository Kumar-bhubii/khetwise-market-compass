import { useState, type FormEvent } from "react";
import { Leaf, LoaderCircle, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n";

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Mode = "signin" | "signup" | "forgot";
export const MIN_PASSWORD_LENGTH = 8;

function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // The message shown once a confirmation or reset email is on its way.
  const [sent, setSent] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setSent(null);
    setPassword("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent(t("auth.resetSent"));
      } else if (mode === "signup") {
        if (password.length < MIN_PASSWORD_LENGTH) throw new Error(t("auth.passwordShort", { n: MIN_PASSWORD_LENGTH }));
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } },
        });
        if (error) throw error;
        // The farmer is signed in only after opening the confirmation link.
        if (!data.session) setSent(t("auth.checkEmail"));
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : t("auth.oauthFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function withProvider(provider: "google" | "lovable") {
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) toast.error(result.error.message || t("auth.oauthFailed"));
    } catch {
      toast.error(t("auth.oauthFailed"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto rounded-3xl border-primary/10 p-0">
        <div className="bg-primary px-7 py-6 text-primary-foreground">
          <span className="mb-4 grid size-10 place-items-center rounded-xl bg-white/10"><Leaf /></span>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-semibold">{t("auth.title")}</DialogTitle>
            <DialogDescription className="text-primary-foreground/70">{t("auth.subtitle")}</DialogDescription>
          </DialogHeader>
        </div>
        <div className="p-7">
          {sent ? (
            <div className="text-center">
              <MailCheck className="mx-auto size-10 text-primary" />
              <p role="status" className="mt-4 leading-6">{sent}</p>
              <Button type="button" variant="outline" className="mt-6 h-11 w-full rounded-xl" onClick={() => switchMode("signin")}>
                {t("auth.backToSignIn")}
              </Button>
            </div>
          ) : (
            <>
              <form onSubmit={(event) => void submit(event)} className="grid gap-4">
                {mode === "signup" && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="auth-name">{t("auth.name")}</Label>
                    <Input id="auth-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="h-11 rounded-xl" />
                  </div>
                )}
                <div className="grid gap-1.5">
                  <Label htmlFor="auth-email">{t("auth.email")}</Label>
                  <Input id="auth-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} className="h-11 rounded-xl" />
                </div>
                {mode !== "forgot" && (
                  <div className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="auth-password">{t("auth.password")}</Label>
                      {mode === "signin" && (
                        <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => switchMode("forgot")}>
                          {t("auth.forgot")}
                        </button>
                      )}
                    </div>
                    <Input
                      id="auth-password"
                      type="password"
                      required
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      maxLength={128}
                      className="h-11 rounded-xl"
                    />
                  </div>
                )}
                <Button type="submit" disabled={busy} aria-busy={busy} className="h-11 w-full rounded-xl">
                  {busy && <LoaderCircle className="animate-spin" />}
                  {mode === "signin" ? t("auth.signIn") : mode === "signup" ? t("auth.create") : t("auth.sendReset")}
                </Button>
              </form>

              {mode !== "forgot" && (
                <>
                  <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />{t("auth.or")}<span className="h-px flex-1 bg-border" />
                  </div>
                  <div className="grid gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 w-full gap-2.5 rounded-xl border-[#747775] bg-white px-3 font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
                      onClick={() => void withProvider("google")}
                    >
                      <GoogleLogo /> {t("auth.google")}
                    </Button>
                    <Button type="button" variant="outline" className="h-11 w-full gap-2.5 rounded-xl px-3" onClick={() => void withProvider("lovable")}>
                      <LovableMark className="size-[18px]" /> {t("auth.lovable")}
                    </Button>
                  </div>
                </>
              )}

              <p className="mt-5 text-center text-sm text-muted-foreground">
                {mode === "signin" ? t("auth.noAccount") : mode === "signup" ? t("auth.haveAccount") : null}{" "}
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}>
                  {mode === "signin" ? t("auth.create") : mode === "signup" ? t("auth.signIn") : t("auth.backToSignIn")}
                </button>
              </p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
