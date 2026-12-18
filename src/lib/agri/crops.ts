/**
 * Reference agronomy values per crop. These are typical, approximate figures
 * (FAO crop water guidance and general agronomy references); real values vary
 * by variety, region and season. They are shown as guidance, never as a promise.
 */
export interface CropInfo {
  name: string;
  category: "Cereal" | "Pulse" | "Fruit" | "Fibre" | "Plantation";
  season: string;
  /** mm of water over the growing period (or per year for perennials) */
  waterMm: [number, number];
  duration: string;
  /** Typical yield in quintals per hectare */
  yieldQ: number;
  soils: string[];
  benefit: string;
  /** deg C: [lowest tolerated, best from, best to, highest tolerated] */
  temp: [number, number, number, number];
  /** Sowing-to-harvest windows as [first month, length in months]; empty for perennial crops */
  windows: [number, number][];
  /** Metres above sea level where the crop is commonly grown in India; null when not limiting */
  elevation: [number, number] | null;
  /** Copes with standing water for a while */
  wetTolerant?: true;
}

export const SOIL_TYPES = [
  "Alluvial",
  "Black",
  "Red",
  "Laterite",
  "Sandy",
  "Loamy",
  "Clay",
  "Mountain",
] as const;

export const CROPS: Record<string, CropInfo> = {
  rice: { name: "Rice", category: "Cereal", season: "Kharif (monsoon)", waterMm: [900, 1500], duration: "110–150 days", yieldQ: 40, soils: ["Alluvial", "Clay", "Loamy"], benefit: "Staple grain with assured government procurement in many states.", temp: [16, 22, 32, 38], windows: [[6, 5], [11, 5]], elevation: [0, 2000], wetTolerant: true },
  maize: { name: "Maize", category: "Cereal", season: "Kharif and Rabi", waterMm: [500, 800], duration: "95–120 days", yieldQ: 30, soils: ["Alluvial", "Loamy", "Red", "Black"], benefit: "Flexible crop sold for food, poultry feed and starch.", temp: [10, 21, 30, 38], windows: [[6, 4], [10, 4], [2, 4]], elevation: [0, 2700] },
  chickpea: { name: "Chickpea", category: "Pulse", season: "Rabi (winter)", waterMm: [300, 450], duration: "95–120 days", yieldQ: 12, soils: ["Black", "Loamy", "Alluvial"], benefit: "Needs little water and adds nitrogen back to the soil.", temp: [5, 15, 27, 32], windows: [[10, 4]], elevation: null },
  kidneybeans: { name: "Kidney beans", category: "Pulse", season: "Kharif in hills, Rabi in plains", waterMm: [300, 500], duration: "90–120 days", yieldQ: 12, soils: ["Loamy", "Mountain", "Alluvial"], benefit: "High-value pulse that improves soil nitrogen.", temp: [10, 15, 25, 30], windows: [[6, 4], [10, 4]], elevation: null },
  pigeonpeas: { name: "Pigeon peas", category: "Pulse", season: "Kharif (monsoon)", waterMm: [600, 1000], duration: "150–200 days", yieldQ: 10, soils: ["Black", "Red", "Loamy", "Alluvial"], benefit: "Deep roots tolerate dry spells and improve soil structure.", temp: [15, 20, 32, 38], windows: [[6, 6]], elevation: null },
  mothbeans: { name: "Moth beans", category: "Pulse", season: "Kharif (monsoon)", waterMm: [200, 350], duration: "65–90 days", yieldQ: 5, soils: ["Sandy", "Loamy"], benefit: "One of the most drought-hardy pulses for dry sandy land.", temp: [18, 24, 34, 42], windows: [[7, 3]], elevation: null },
  mungbean: { name: "Mung bean", category: "Pulse", season: "Kharif and summer", waterMm: [300, 450], duration: "60–75 days", yieldQ: 7, soils: ["Loamy", "Alluvial", "Sandy", "Red"], benefit: "Short crop that fits between two main seasons.", temp: [15, 25, 35, 40], windows: [[7, 3], [3, 3]], elevation: null },
  blackgram: { name: "Black gram", category: "Pulse", season: "Kharif and Rabi", waterMm: [350, 500], duration: "70–90 days", yieldQ: 7, soils: ["Black", "Loamy", "Clay", "Alluvial"], benefit: "Short-duration pulse that restores soil nitrogen.", temp: [15, 25, 35, 40], windows: [[6, 3], [10, 3]], elevation: null },
  lentil: { name: "Lentil", category: "Pulse", season: "Rabi (winter)", waterMm: [250, 400], duration: "110–130 days", yieldQ: 10, soils: ["Alluvial", "Loamy", "Black"], benefit: "Low-water winter pulse with steady household demand.", temp: [5, 15, 25, 30], windows: [[10, 4]], elevation: null },
  pomegranate: { name: "Pomegranate", category: "Fruit", season: "Perennial orchard", waterMm: [500, 800], duration: "Perennial; first fruit in 2–3 years", yieldQ: 120, soils: ["Loamy", "Sandy", "Black", "Red"], benefit: "Drought-tolerant fruit suited to dry regions.", temp: [5, 22, 35, 42], windows: [], elevation: [0, 1800] },
  banana: { name: "Banana", category: "Fruit", season: "Year-round planting", waterMm: [1200, 2200], duration: "11–14 months", yieldQ: 350, soils: ["Alluvial", "Loamy", "Clay"], benefit: "High output per hectare with year-round sales.", temp: [12, 24, 32, 38], windows: [], elevation: [0, 1200] },
  mango: { name: "Mango", category: "Fruit", season: "Perennial orchard", waterMm: [750, 1200], duration: "Perennial; first fruit in 4–5 years", yieldQ: 80, soils: ["Alluvial", "Loamy", "Laterite", "Red"], benefit: "Long-lived orchard crop with strong summer demand.", temp: [5, 22, 32, 42], windows: [], elevation: [0, 1100] },
  grapes: { name: "Grapes", category: "Fruit", season: "Perennial vineyard", waterMm: [500, 900], duration: "Perennial; first fruit in 2–3 years", yieldQ: 200, soils: ["Loamy", "Sandy", "Black", "Red"], benefit: "High-value fruit for table use, raisins and export.", temp: [5, 15, 32, 40], windows: [], elevation: null },
  watermelon: { name: "Watermelon", category: "Fruit", season: "Summer (Zaid)", waterMm: [400, 600], duration: "80–100 days", yieldQ: 250, soils: ["Sandy", "Loamy", "Alluvial"], benefit: "Quick summer crop for riverbeds and sandy land.", temp: [15, 22, 32, 40], windows: [[1, 4]], elevation: null },
  muskmelon: { name: "Muskmelon", category: "Fruit", season: "Summer (Zaid)", waterMm: [400, 600], duration: "85–110 days", yieldQ: 150, soils: ["Sandy", "Loamy", "Alluvial"], benefit: "Short summer crop that suits light, well-drained soil.", temp: [15, 24, 34, 40], windows: [[2, 4]], elevation: null },
  apple: { name: "Apple", category: "Fruit", season: "Perennial orchard (temperate)", waterMm: [800, 1200], duration: "Perennial; first fruit in 4–6 years", yieldQ: 100, soils: ["Mountain", "Loamy"], benefit: "Premium fruit for cool hill regions.", temp: [-5, 10, 24, 30], windows: [], elevation: [1200, 3000] },
  orange: { name: "Orange", category: "Fruit", season: "Perennial orchard", waterMm: [900, 1200], duration: "Perennial; first fruit in 3–5 years", yieldQ: 100, soils: ["Loamy", "Red", "Black", "Alluvial"], benefit: "Steady citrus demand for fresh fruit and juice.", temp: [5, 16, 30, 38], windows: [], elevation: [0, 1500] },
  papaya: { name: "Papaya", category: "Fruit", season: "Year-round planting", waterMm: [1200, 1800], duration: "9–11 months to first harvest", yieldQ: 400, soils: ["Loamy", "Alluvial", "Red"], benefit: "Fast-bearing fruit with a long picking period.", temp: [10, 22, 32, 40], windows: [], elevation: [0, 1000] },
  coconut: { name: "Coconut", category: "Plantation", season: "Perennial plantation", waterMm: [1300, 2300], duration: "Perennial; first nuts in 5–7 years", yieldQ: 100, soils: ["Sandy", "Laterite", "Alluvial", "Loamy"], benefit: "Long-term income from nuts, copra, oil and coir.", temp: [15, 24, 32, 38], windows: [], elevation: [0, 600] },
  cotton: { name: "Cotton", category: "Fibre", season: "Kharif (monsoon)", waterMm: [700, 1300], duration: "160–190 days", yieldQ: 15, soils: ["Black", "Alluvial", "Red"], benefit: "Main cash fibre crop with a support price.", temp: [15, 21, 32, 40], windows: [[5, 6]], elevation: null },
  jute: { name: "Jute", category: "Fibre", season: "Kharif (pre-monsoon sowing)", waterMm: [1200, 1500], duration: "110–140 days", yieldQ: 25, soils: ["Alluvial", "Loamy", "Clay"], benefit: "Fibre crop for humid, high-rainfall river plains.", temp: [18, 24, 35, 40], windows: [[3, 5]], elevation: null, wetTolerant: true },
  coffee: { name: "Coffee", category: "Plantation", season: "Perennial plantation (shade grown)", waterMm: [1500, 2500], duration: "Perennial; first crop in 3–4 years", yieldQ: 8, soils: ["Laterite", "Red", "Mountain", "Loamy"], benefit: "Export plantation crop for humid hill slopes.", temp: [8, 15, 28, 32], windows: [], elevation: [500, 1800] },
};

export function cropName(id: string): string {
  return CROPS[id]?.name ?? id.charAt(0).toUpperCase() + id.slice(1);
}

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan",
  "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
] as const;
