import { Mic, MicOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSpeech } from "@/hooks/use-speech";
import { useI18n } from "@/lib/i18n";

interface VoiceButtonProps {
  /** Name of what is being dictated, already translated */
  field: string;
  onText: (text: string) => void;
  /** Show the label beside the icon */
  withLabel?: boolean;
  className?: string;
}

/** Microphone button. Disabled with an explanation when the browser cannot recognise speech. */
export function VoiceButton({ field, onText, withLabel = false, className = "" }: VoiceButtonProps) {
  const { t, speechLang } = useI18n();
  const { supported, listening, listen, stop } = useSpeech(speechLang);
  const unavailable = supported === false;
  const label = unavailable ? t("voice.unavailable") : listening ? t("voice.stop") : t("voice.speak", { field });

  function toggle() {
    if (listening) {
      stop();
      return;
    }
    listen(onText, (code) => {
      if (code === "no-speech" || code === "aborted") toast.message(t("voice.noSpeech"));
      else if (code === "not-allowed" || code === "service-not-allowed") toast.error(t("voice.denied"));
      else toast.error(t("voice.failed"));
    });
  }

  return (
    <Button
      type="button"
      variant={listening ? "default" : "outline"}
      size={withLabel ? "sm" : "icon"}
      onClick={toggle}
      disabled={unavailable}
      aria-label={label}
      aria-pressed={listening}
      title={label}
      className={`shrink-0 rounded-full ${withLabel ? "" : "size-11"} ${listening ? "animate-pulse" : "text-primary"} ${className}`}
    >
      {unavailable ? <MicOff /> : <Mic />}
      {withLabel && <span>{listening ? t("voice.listening") : t("voice.speak", { field })}</span>}
    </Button>
  );
}
