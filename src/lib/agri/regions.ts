/**
 * General reference of where each of the 22 crops is commonly grown and which soils dominate,
 * by state. Compiled from widely published state cropping patterns; it is not district-level
 * statistics and is used only for the explainable regional layer, never as model input.
 */
export interface RegionInfo {
  /** Crops the state is well known for */
  major: string[];
  /** Crops grown in parts of the state */
  grown: string[];
  soils: string[];
}

export const REGIONS: Record<string, RegionInfo> = {
  "Andhra Pradesh": { major: ["rice", "cotton", "maize", "chickpea", "blackgram", "mango", "banana", "papaya", "coconut", "pigeonpeas"], grown: ["mungbean", "orange", "pomegranate", "watermelon", "muskmelon", "coffee", "grapes"], soils: ["Red", "Black", "Alluvial", "Laterite"] },
  "Arunachal Pradesh": { major: ["rice", "maize", "orange"], grown: ["apple", "kidneybeans", "banana"], soils: ["Mountain", "Loamy"] },
  Assam: { major: ["rice", "jute", "banana"], grown: ["coconut", "orange", "papaya", "maize", "blackgram", "lentil"], soils: ["Alluvial", "Laterite", "Red"] },
  Bihar: { major: ["rice", "maize", "lentil", "jute", "mango", "banana", "chickpea"], grown: ["pigeonpeas", "mungbean", "papaya", "watermelon", "muskmelon", "blackgram"], soils: ["Alluvial", "Loamy"] },
  Chhattisgarh: { major: ["rice", "maize", "chickpea", "pigeonpeas", "blackgram"], grown: ["lentil", "mungbean", "mango", "banana", "papaya"], soils: ["Red", "Black", "Laterite"] },
  Goa: { major: ["rice", "coconut", "mango"], grown: ["banana", "papaya", "watermelon"], soils: ["Laterite", "Alluvial"] },
  Gujarat: { major: ["cotton", "pigeonpeas", "chickpea", "banana", "mango", "pomegranate", "papaya", "maize"], grown: ["rice", "mungbean", "mothbeans", "blackgram", "watermelon", "muskmelon", "coconut"], soils: ["Black", "Alluvial", "Sandy"] },
  Haryana: { major: ["rice", "cotton"], grown: ["chickpea", "maize", "mungbean", "watermelon", "muskmelon", "mothbeans", "lentil"], soils: ["Alluvial", "Sandy", "Loamy"] },
  "Himachal Pradesh": { major: ["apple", "maize", "kidneybeans"], grown: ["rice", "orange", "mango", "pomegranate", "lentil", "blackgram"], soils: ["Mountain", "Loamy"] },
  Jharkhand: { major: ["rice", "maize", "pigeonpeas", "chickpea", "blackgram"], grown: ["lentil", "mango", "papaya", "watermelon", "mungbean"], soils: ["Red", "Laterite"] },
  Karnataka: { major: ["rice", "maize", "pigeonpeas", "chickpea", "cotton", "coffee", "coconut", "mango", "grapes", "pomegranate", "banana"], grown: ["mungbean", "blackgram", "papaya", "watermelon", "muskmelon", "orange"], soils: ["Red", "Black", "Laterite"] },
  Kerala: { major: ["coconut", "rice", "banana", "coffee"], grown: ["mango", "papaya"], soils: ["Laterite", "Alluvial", "Sandy"] },
  "Madhya Pradesh": { major: ["chickpea", "lentil", "maize", "rice", "pigeonpeas", "blackgram", "cotton", "orange"], grown: ["mungbean", "mango", "banana", "pomegranate", "papaya", "watermelon", "muskmelon"], soils: ["Black", "Alluvial", "Red"] },
  Maharashtra: { major: ["cotton", "pigeonpeas", "chickpea", "grapes", "pomegranate", "banana", "orange", "mango", "maize", "rice"], grown: ["mungbean", "blackgram", "mothbeans", "papaya", "watermelon", "muskmelon", "coconut"], soils: ["Black", "Laterite", "Red"] },
  Manipur: { major: ["rice", "maize"], grown: ["orange", "banana", "kidneybeans", "papaya"], soils: ["Mountain", "Alluvial"] },
  Meghalaya: { major: ["rice", "maize", "orange"], grown: ["banana", "jute", "papaya"], soils: ["Mountain", "Laterite", "Red"] },
  Mizoram: { major: ["rice", "maize"], grown: ["orange", "banana", "papaya", "grapes"], soils: ["Mountain", "Laterite"] },
  Nagaland: { major: ["rice", "maize"], grown: ["kidneybeans", "orange", "banana", "papaya"], soils: ["Mountain", "Laterite"] },
  Odisha: { major: ["rice", "mungbean", "blackgram", "pigeonpeas", "coconut", "mango", "banana"], grown: ["jute", "maize", "cotton", "papaya", "watermelon", "chickpea", "coffee"], soils: ["Red", "Laterite", "Alluvial", "Black"] },
  Punjab: { major: ["rice", "cotton", "maize"], grown: ["chickpea", "lentil", "mungbean", "orange", "watermelon", "muskmelon", "grapes"], soils: ["Alluvial", "Sandy", "Loamy"] },
  Rajasthan: { major: ["mothbeans", "chickpea", "mungbean", "maize", "cotton", "orange"], grown: ["pomegranate", "lentil", "blackgram", "pigeonpeas", "watermelon", "muskmelon", "rice"], soils: ["Sandy", "Alluvial", "Black", "Red"] },
  Sikkim: { major: ["maize", "rice", "orange"], grown: ["kidneybeans", "blackgram", "apple"], soils: ["Mountain"] },
  "Tamil Nadu": { major: ["rice", "coconut", "banana", "mango", "maize", "cotton", "blackgram", "mungbean"], grown: ["pigeonpeas", "chickpea", "grapes", "papaya", "watermelon", "muskmelon", "coffee", "pomegranate"], soils: ["Red", "Black", "Alluvial", "Laterite"] },
  Telangana: { major: ["rice", "cotton", "maize", "pigeonpeas", "chickpea", "mango"], grown: ["mungbean", "blackgram", "orange", "papaya", "watermelon", "muskmelon", "grapes", "pomegranate"], soils: ["Red", "Black"] },
  Tripura: { major: ["rice", "banana"], grown: ["jute", "coconut", "orange", "papaya", "maize", "mango"], soils: ["Red", "Laterite", "Alluvial"] },
  "Uttar Pradesh": { major: ["rice", "maize", "chickpea", "lentil", "pigeonpeas", "blackgram", "mungbean", "mango", "watermelon", "muskmelon"], grown: ["banana", "papaya", "jute", "cotton", "mothbeans"], soils: ["Alluvial", "Loamy"] },
  Uttarakhand: { major: ["rice", "maize", "kidneybeans", "apple", "lentil"], grown: ["mango", "orange", "blackgram", "chickpea"], soils: ["Mountain", "Alluvial"] },
  "West Bengal": { major: ["rice", "jute", "lentil", "maize", "mango", "banana"], grown: ["coconut", "papaya", "chickpea", "mungbean", "blackgram", "watermelon", "orange"], soils: ["Alluvial", "Laterite", "Red", "Mountain"] },
  "Andaman and Nicobar Islands": { major: ["coconut", "rice"], grown: ["banana", "mango", "papaya"], soils: ["Alluvial", "Sandy"] },
  "Dadra and Nagar Haveli and Daman and Diu": { major: ["rice"], grown: ["mango", "coconut", "banana"], soils: ["Alluvial", "Laterite"] },
  Delhi: { major: [], grown: ["rice", "maize", "mungbean", "watermelon", "muskmelon"], soils: ["Alluvial", "Sandy"] },
  "Jammu and Kashmir": { major: ["apple", "rice", "maize", "kidneybeans"], grown: ["orange", "mango", "lentil", "blackgram", "grapes"], soils: ["Mountain", "Alluvial"] },
  Ladakh: { major: [], grown: ["apple"], soils: ["Mountain", "Sandy"] },
  Lakshadweep: { major: ["coconut"], grown: ["banana", "papaya"], soils: ["Sandy"] },
  Puducherry: { major: ["rice", "coconut"], grown: ["blackgram", "mungbean", "banana", "cotton", "mango"], soils: ["Alluvial", "Red"] },
};
