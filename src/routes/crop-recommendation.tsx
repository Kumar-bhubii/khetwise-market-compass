import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { CropGuide } from "@/components/agri/CropGuide";
import { RecommendationForm } from "@/components/agri/RecommendationForm";
import { RecommendationResults } from "@/components/agri/RecommendationResults";
import { SavedHistory } from "@/components/agri/SavedHistory";
import { useAuthDialog } from "@/components/auth/auth-dialog-context";
import { useAuth } from "@/hooks/use-auth";
import type { RecommendationResult } from "@/lib/agri/types";
import { saveRecommendation } from "@/lib/farmer";
import metrics from "@/lib/ml/model-metrics.json";
import { useI18n } from "@/lib/i18n";

const TITLE = "Crop recommendation — AgriSmart";
const DESCRIPTION = "Enter your location, soil test and climate to get up to five crops ranked by a trained model, regional fit, weather risk, mandi prices and estimated profit.";

// A recommendation the farmer asked to save before signing in; it survives the trip to the sign-in page.
const PENDING_SAVE_KEY = "agrismart.pendingSave";

export const Route = createFileRoute("/crop-recommendation")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CropRecommendation,
});

const accuracy = `${(metrics.test.accuracy * 100).toFixed(1)}%`;

function CropRecommendation() {
  const { user } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { open: authOpen, setOpen: setAuthOpen } = useAuthDialog();
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [saveAfterSignIn, setSaveAfterSignIn] = useState(false);

  const save = useMutation({
    mutationFn: saveRecommendation,
    onSuccess: async (_saved, variables) => {
      setSavedKey(variables.generatedAt);
      await queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      toast.success(t("save.done"));
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : t("save.failed")),
  });
  const { mutate: saveNow } = save;

  // Finish a save that was started before the farmer signed in.
  useEffect(() => {
    if (!saveAfterSignIn || !user || !result) return;
    setSaveAfterSignIn(false);
    window.sessionStorage.removeItem(PENDING_SAVE_KEY);
    saveNow(result);
  }, [result, saveAfterSignIn, saveNow, user]);

  // Sign-in can leave the page: once the farmer is back and signed in, restore the result they wanted saved.
  useEffect(() => {
    if (!user) return;
    const pending = window.sessionStorage.getItem(PENDING_SAVE_KEY);
    if (!pending) return;
    window.sessionStorage.removeItem(PENDING_SAVE_KEY);
    try {
      const restored = JSON.parse(pending) as RecommendationResult;
      setResult((current) => current ?? restored);
      setSaveAfterSignIn(true);
    } catch {
      // A damaged copy is dropped; the farmer can run the recommendation again.
    }
  }, [user]);

  // Closing the sign-in window without signing in cancels the pending save.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !authOpen && !user) {
      setSaveAfterSignIn(false);
      window.sessionStorage.removeItem(PENDING_SAVE_KEY);
    }
    wasOpen.current = authOpen;
  }, [authOpen, user]);

  function handleSave() {
    if (!result) return;
    if (!user) {
      setSaveAfterSignIn(true);
      try {
        window.sessionStorage.setItem(PENDING_SAVE_KEY, JSON.stringify(result));
      } catch {
        // Storage can be full or blocked; sign-in in a pop-up still keeps the result on screen.
      }
      setAuthOpen(true);
      return;
    }
    save.mutate(result);
  }

  function openSaved(saved: RecommendationResult) {
    // Results saved before the regional, weather and profit layers existed cannot be shown here.
    if ((saved as { version?: number }).version !== 2) {
      toast.message(t("saved.old"));
      return;
    }
    setResult(saved);
    setSavedKey(saved.generatedAt);
    window.setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  }

  return (
    <>
      <section className="field-texture border-b">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_minmax(0,520px)] lg:items-start lg:gap-16">
          <div className="lg:pt-6">
            <p className="eyebrow">{t("nav.crop")}</p>
            <h1 className="section-title mt-3">{t("crop.page.title")}</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">{t("crop.page.intro")}</p>
            <dl className="mt-8 grid max-w-lg grid-cols-3 gap-6 border-t pt-6">
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.crops")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold">{metrics.dataset.classes}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.accuracy")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold">{accuracy}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("hero.samples")}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold">{metrics.dataset.rows_used.toLocaleString("en-IN")}</dd>
              </div>
            </dl>
            <p className="mt-6 flex max-w-lg items-start gap-2 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
              {t("hero.note")}
            </p>
          </div>
          <RecommendationForm
            onResult={(next) => {
              setResult(next);
              setSavedKey(null);
            }}
          />
        </div>
      </section>

      {result && (
        <RecommendationResults
          key={result.generatedAt}
          result={result}
          onSave={handleSave}
          saving={save.isPending}
          saved={savedKey === result.generatedAt}
        />
      )}

      <SavedHistory onOpen={openSaved} />
      <CropGuide />
    </>
  );
}
