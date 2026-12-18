import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CROPS, INDIAN_STATES, SOIL_TYPES } from "@/lib/agri/crops";
import { findCrop, findState, parseSoilSpeech } from "@/lib/agri/voice-parse";
import { COST_KEYS, FEATURE_KEYS, SCORE_KEYS } from "@/lib/agri/types";
import { DICTS, translate } from "@/lib/i18n";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return ["i18n", "test", "ui", "integrations"].includes(name) ? [] : sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("translations", () => {
  const en = Object.keys(DICTS.en).sort();

  it("has the same keys in English, Hindi and Bengali", () => {
    expect(Object.keys(DICTS.hi).sort()).toEqual(en);
    expect(Object.keys(DICTS.bn).sort()).toEqual(en);
  });

  it("keeps every placeholder in each language", () => {
    const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    for (const key of en) {
      expect(holes(DICTS.hi[key] ?? ""), `hi ${key}`).toBe(holes(DICTS.en[key] ?? ""));
      expect(holes(DICTS.bn[key] ?? ""), `bn ${key}`).toBe(holes(DICTS.en[key] ?? ""));
    }
  });

  it("covers every key the screens and the engine use", () => {
    const used = new Set<string>();
    for (const file of sources("src")) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/(?<![\w.])(?:t|msg)\(\s*"([\w. -]+)"/g)) used.add(m[1] ?? "");
      for (const m of text.matchAll(/"@([\w-]+\.[\w. -]+?)"/g)) used.add(m[1] ?? "");
      for (const m of text.matchAll(/[?:]\s*"((?:geo|wx|water|soil|eng|prep|mkt|notice|form)\.[\w.-]+)"/g)) used.add(m[1] ?? "");
      for (const m of text.matchAll(/key: "(how\.\d)"/g)) {
        used.add(`${m[1]}.title`);
        used.add(`${m[1]}.text`);
      }
    }
    for (const id of Object.keys(CROPS)) for (const p of ["crop", "benefit", "season", "duration"]) used.add(`${p}.${id}`);
    for (const s of INDIAN_STATES) used.add(`state.${s}`);
    for (const s of SOIL_TYPES) used.add(`soil.${s}`);
    for (const f of FEATURE_KEYS) used.add(`feature.${f}`);
    for (const c of COST_KEYS) used.add(`cost.${c}`);
    for (const s of SCORE_KEYS) for (const suffix of ["", ".short", ".what"]) used.add(`score.${s}${suffix}`);
    for (let m = 1; m <= 12; m++) {
      used.add(`month.${m}`);
      used.add(`monthShort.${m}`);
    }
    for (const n of ["N", "P", "K", "ph"]) for (const s of ["low", "high"]) used.add(`soil.imp.${n}.${s}`);
    const missing = [...used].filter((key) => key && !(key in DICTS.en));
    expect(missing).toEqual([]);
  });

  it("translates names passed as @keys", () => {
    expect(translate("hi", "geo.adv.major", { crop: "@crop.rice", state: "@state.Punjab" })).toBe("पंजाब धान की खेती के लिए जाना जाता है।");
    expect(translate("bn", "eng.exp.matched", { features: "@feature.N,@feature.ph" })).toContain("নাইট্রোজেন, মাটির pH");
  });
});

describe("voice input", () => {
  it("reads soil values spoken in English, Hindi and Bengali", () => {
    expect(parseSoilSpeech("nitrogen 90 phosphorus 42 potassium 43 pH 6.5")).toEqual({ N: 90, P: 42, K: 43, ph: 6.5 });
    expect(parseSoilSpeech("नाइट्रोजन ९० फास्फोरस ४२ पोटाश ४३ पीएच ६.५ नमी 30")).toEqual({ N: 90, P: 42, K: 43, ph: 6.5, moisture: 30 });
    expect(parseSoilSpeech("নাইট্রোজেন ৯০ ফসফরাস ৪২ পটাশিয়াম ৪৩ পিএইচ ৬.৫")).toEqual({ N: 90, P: 42, K: 43, ph: 6.5 });
  });
  it("finds nothing in an unrelated sentence", () => {
    expect(parseSoilSpeech("hello there")).toEqual({});
  });
  it("finds the state and crop named in a sentence", () => {
    expect(findState("Ludhiana Punjab", (s) => s)).toBe("Punjab");
    expect(findState("नदिया पश्चिम बंगाल", (s) => translate("hi", `state.${s}`))).toBe("West Bengal");
    expect(findCrop("ধানের কত জল লাগে", (id) => translate("bn", `crop.${id}`))).toBe("rice");
    expect(findCrop("how much water does cotton need", (id) => id)).toBe("cotton");
  });
});
