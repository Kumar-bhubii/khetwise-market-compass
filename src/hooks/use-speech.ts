import { useCallback, useEffect, useRef, useState } from "react";

interface RecognitionResult {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionResult) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Microphone dictation through the browser's speech recognition. `supported` is null until the
 * page has loaded in the browser, then true or false; typing always stays available.
 */
export function useSpeech(lang: string) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const active = useRef<Recognition | null>(null);

  useEffect(() => {
    setSupported(getCtor() !== null);
    return () => active.current?.stop();
  }, []);

  const listen = useCallback(
    (onText: (text: string) => void, onError: (code: string) => void) => {
      const Ctor = getCtor();
      if (!Ctor) {
        onError("unsupported");
        return;
      }
      active.current?.stop();
      const rec = new Ctor();
      rec.lang = lang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const text = event.results[0]?.[0]?.transcript ?? "";
        if (text.trim()) onText(text.trim());
      };
      rec.onerror = (event) => onError(event.error);
      rec.onend = () => {
        setListening(false);
        active.current = null;
      };
      active.current = rec;
      setListening(true);
      try {
        rec.start();
      } catch {
        setListening(false);
        onError("start-failed");
      }
    },
    [lang],
  );

  const stop = useCallback(() => active.current?.stop(), []);
  return { supported, listening, listen, stop };
}
