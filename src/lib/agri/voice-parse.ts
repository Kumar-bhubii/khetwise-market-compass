import { CROPS, INDIAN_STATES } from "./crops";

const DIGITS = "०१२३४५६७८९০১২৩৪৫৬৭৮৯";

/** Hindi and Bengali digits to 0-9, lower case, "p h" and "p.h." to "ph". */
export function normalizeSpeech(text: string): string {
  return text
    .replace(/[०-९০-৯]/g, (d) => String(DIGITS.indexOf(d) % 10))
    .toLowerCase()
    .replace(/p\.?\s?h\.?(?=\s|$|[^a-z])/g, "ph")
    .replace(/पी\s?एच/g, "ph")
    .replace(/পি\s?এইচ/g, "ph");
}

const WORDS = {
  N: ["nitrogen", "नाइट्रोजन", "नत्रजन", "নাইট্রোজেন"],
  P: ["phosphorus", "phosphorous", "फास्फोरस", "फॉस्फोरस", "फोस्फोरस", "ফসফরাস"],
  K: ["potassium", "potash", "पोटैशियम", "पोटेशियम", "पोटाश", "পটাশিয়াম", "পটাসিয়াম", "পটাশ"],
  ph: ["ph"],
  moisture: ["moisture", "नमी", "আর্দ্রতা"],
} as const;
export type SpokenSoil = Partial<Record<keyof typeof WORDS, number>>;

/** Reads soil values out of a spoken sentence such as "nitrogen 90 phosphorus 42 pH 6.5". */
export function parseSoilSpeech(text: string): SpokenSoil {
  const s = normalizeSpeech(text);
  const out: SpokenSoil = {};
  for (const key of Object.keys(WORDS) as (keyof typeof WORDS)[]) {
    for (const word of WORDS[key]) {
      // "ph" must stand alone, or it would match the start of "phosphorus".
      const at = word === "ph" ? s.search(/(?<![a-z])ph(?![a-z])/) : s.indexOf(word);
      if (at < 0) continue;
      const m = /^[^0-9]{0,20}?(\d+(?:\.\d+)?)/.exec(s.slice(at + word.length));
      if (m?.[1]) {
        out[key] = Number(m[1]);
        break;
      }
    }
  }
  return out;
}

/** The state named in a spoken phrase, matched on its English or translated name. */
export function findState(text: string, translated: (state: string) => string): string | null {
  const s = text.toLowerCase();
  for (const state of INDIAN_STATES) {
    if (s.includes(state.toLowerCase()) || s.includes(translated(state).toLowerCase())) return state;
  }
  return null;
}

/** The crop named in a typed or spoken question, matched on its English or translated name. */
export function findCrop(text: string, translated: (crop: string) => string): string | null {
  const s = text.toLowerCase();
  let best: string | null = null;
  let length = 0;
  for (const [id, info] of Object.entries(CROPS)) {
    for (const name of [info.name.toLowerCase(), translated(id).toLowerCase(), id]) {
      if (name.length > length && s.includes(name)) {
        best = id;
        length = name.length;
      }
    }
  }
  return best;
}
