import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { cropName } from "@/lib/agri/crops";
import type { RecommendationInput, RecommendationResult } from "@/lib/agri/types";

export interface SavedRecommendation {
  id: string;
  topCrop: string;
  locationLabel: string;
  createdAt: string;
  result: RecommendationResult;
}

function locationLabel(input: RecommendationInput["location"]) {
  return [input.village, input.district, input.state]
    .filter(Boolean)
    .join(", ");
}

export async function saveRecommendation(result: RecommendationResult) {
  const session = await supabase.auth.getSession();
  const userId = session.data.session?.user.id;
  if (!userId) throw new Error("Please sign in to save this recommendation.");
  const { location, soil } = result.input;
  const first = result.crops[0];
  const topCrop = first ? cropName(first.crop) : undefined;
  if (!topCrop) throw new Error("There is no crop recommendation to save yet.");

  const [farmResult, soilResult] = await Promise.all([
    supabase.from("farms").upsert({
      user_id: userId,
      name: location.farmName || null,
      state: location.state,
      district: location.district,
      village: location.village || null,
      latitude: location.latitude,
      longitude: location.longitude,
    }, { onConflict: "user_id" }),
    supabase.from("soil_records").insert({
      user_id: userId,
      nitrogen: soil.N,
      phosphorus: soil.P,
      potassium: soil.K,
      ph: soil.ph,
      soil_type: soil.soilType || null,
      moisture: soil.moisture,
      soil_temperature: soil.soilTemperature,
    }),
  ]);

  if (farmResult.error) throw new Error(farmResult.error.message);
  if (soilResult.error) throw new Error(soilResult.error.message);

  const { data, error } = await supabase.from("recommendations").insert({
    user_id: userId,
    top_crop: topCrop,
    location_label: locationLabel(location) || "My farm",
    result: result as unknown as NonNullable<Json>,
  }).select("id, top_crop, location_label, created_at, result").single();

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    topCrop: data.top_crop,
    locationLabel: data.location_label,
    createdAt: data.created_at,
    result: data.result as unknown as RecommendationResult,
  } satisfies SavedRecommendation;
}

export async function listRecommendations(): Promise<SavedRecommendation[]> {
  const { data, error } = await supabase
    .from("recommendations")
    .select("id, top_crop, location_label, created_at, result")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  return data.map((row) => ({
    id: row.id,
    topCrop: row.top_crop,
    locationLabel: row.location_label,
    createdAt: row.created_at,
    result: row.result as unknown as RecommendationResult,
  }));
}

export async function deleteRecommendation(id: string) {
  const { error } = await supabase.from("recommendations").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function updateProfileName(fullName: string) {
  const session = await supabase.auth.getSession();
  const userId = session.data.session?.user.id;
  if (!userId) throw new Error("Please sign in again.");
  const { error } = await supabase.from("profiles").upsert({
    id: userId,
    full_name: fullName.trim(),
  });
  if (error) throw new Error(error.message);
}
