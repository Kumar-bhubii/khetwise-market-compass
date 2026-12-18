-- AgriSmart database schema (Lovable Cloud / PostgreSQL)
-- Profiles, farm details, soil records, recommendation history and market data.

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Profiles -------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()));
CREATE POLICY "Users create own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Each new account gets a profile row.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Farms (one farm profile per farmer) ----------------------------------
CREATE TABLE public.farms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid(),
  name text,
  state text NOT NULL,
  district text NOT NULL,
  village text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.farms TO authenticated;
GRANT ALL ON public.farms TO service_role;
ALTER TABLE public.farms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own farm" ON public.farms FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own farm" ON public.farms FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own farm" ON public.farms FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own farm" ON public.farms FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
CREATE TRIGGER farms_set_updated_at BEFORE UPDATE ON public.farms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Soil records ---------------------------------------------------------
CREATE TABLE public.soil_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nitrogen numeric NOT NULL,
  phosphorus numeric NOT NULL,
  potassium numeric NOT NULL,
  ph numeric NOT NULL,
  soil_type text,
  moisture numeric,
  soil_temperature numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX soil_records_user_created_idx ON public.soil_records (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.soil_records TO authenticated;
GRANT ALL ON public.soil_records TO service_role;
ALTER TABLE public.soil_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own soil records" ON public.soil_records FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own soil records" ON public.soil_records FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own soil records" ON public.soil_records FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- Recommendation history -----------------------------------------------
CREATE TABLE public.recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  top_crop text NOT NULL,
  location_label text NOT NULL,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX recommendations_user_created_idx ON public.recommendations (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.recommendations TO authenticated;
GRANT ALL ON public.recommendations TO service_role;
ALTER TABLE public.recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own recommendations" ON public.recommendations FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users create own recommendations" ON public.recommendations FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own recommendations" ON public.recommendations FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- Market data (shared, read-only reference rows) -------------------------
-- source = 'sample' marks illustrative figures that are NOT live mandi prices.
CREATE TABLE public.market_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crop text NOT NULL,
  month date NOT NULL,
  price_per_quintal numeric NOT NULL,
  demand_level text NOT NULL,
  source text NOT NULL DEFAULT 'sample',
  UNIQUE (crop, month, source)
);
GRANT SELECT ON public.market_prices TO anon, authenticated;
GRANT ALL ON public.market_prices TO service_role;
ALTER TABLE public.market_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read market prices" ON public.market_prices FOR SELECT TO anon, authenticated
  USING (true);

INSERT INTO public.market_prices (crop, month, price_per_quintal, demand_level, source) VALUES
  ('rice', '2026-07-01', 2440, 'high', 'sample'),
  ('rice', '2026-08-01', 2480, 'high', 'sample'),
  ('rice', '2026-09-01', 2420, 'high', 'sample'),
  ('rice', '2026-10-01', 2310, 'high', 'sample'),
  ('rice', '2026-11-01', 2270, 'high', 'sample'),
  ('rice', '2026-12-01', 2310, 'high', 'sample'),
  ('maize', '2026-07-01', 2070, 'high', 'sample'),
  ('maize', '2026-08-01', 2050, 'high', 'sample'),
  ('maize', '2026-09-01', 2020, 'high', 'sample'),
  ('maize', '2026-10-01', 2080, 'high', 'sample'),
  ('maize', '2026-11-01', 2200, 'high', 'sample'),
  ('maize', '2026-12-01', 2260, 'high', 'sample'),
  ('chickpea', '2026-07-01', 5390, 'high', 'sample'),
  ('chickpea', '2026-08-01', 5300, 'high', 'sample'),
  ('chickpea', '2026-09-01', 5450, 'high', 'sample'),
  ('chickpea', '2026-10-01', 5680, 'high', 'sample'),
  ('chickpea', '2026-11-01', 5690, 'high', 'sample'),
  ('chickpea', '2026-12-01', 5520, 'high', 'sample'),
  ('kidneybeans', '2026-07-01', 9650, 'medium', 'sample'),
  ('kidneybeans', '2026-08-01', 9750, 'medium', 'sample'),
  ('kidneybeans', '2026-09-01', 9810, 'medium', 'sample'),
  ('kidneybeans', '2026-10-01', 9470, 'medium', 'sample'),
  ('kidneybeans', '2026-11-01', 8970, 'medium', 'sample'),
  ('kidneybeans', '2026-12-01', 8780, 'medium', 'sample'),
  ('pigeonpeas', '2026-07-01', 6670, 'high', 'sample'),
  ('pigeonpeas', '2026-08-01', 6970, 'high', 'sample'),
  ('pigeonpeas', '2026-09-01', 6940, 'high', 'sample'),
  ('pigeonpeas', '2026-10-01', 6910, 'high', 'sample'),
  ('pigeonpeas', '2026-11-01', 7190, 'high', 'sample'),
  ('pigeonpeas', '2026-12-01', 7650, 'high', 'sample'),
  ('mothbeans', '2026-07-01', 6140, 'low', 'sample'),
  ('mothbeans', '2026-08-01', 5930, 'low', 'sample'),
  ('mothbeans', '2026-09-01', 5820, 'low', 'sample'),
  ('mothbeans', '2026-10-01', 5970, 'low', 'sample'),
  ('mothbeans', '2026-11-01', 6160, 'low', 'sample'),
  ('mothbeans', '2026-12-01', 6120, 'low', 'sample'),
  ('mungbean', '2026-07-01', 7810, 'medium', 'sample'),
  ('mungbean', '2026-08-01', 7870, 'medium', 'sample'),
  ('mungbean', '2026-09-01', 8250, 'medium', 'sample'),
  ('mungbean', '2026-10-01', 8550, 'medium', 'sample'),
  ('mungbean', '2026-11-01', 8480, 'medium', 'sample'),
  ('mungbean', '2026-12-01', 8290, 'medium', 'sample'),
  ('blackgram', '2026-07-01', 7560, 'medium', 'sample'),
  ('blackgram', '2026-08-01', 7770, 'medium', 'sample'),
  ('blackgram', '2026-09-01', 7790, 'medium', 'sample'),
  ('blackgram', '2026-10-01', 7500, 'medium', 'sample'),
  ('blackgram', '2026-11-01', 7240, 'medium', 'sample'),
  ('blackgram', '2026-12-01', 7300, 'medium', 'sample'),
  ('lentil', '2026-07-01', 7060, 'medium', 'sample'),
  ('lentil', '2026-08-01', 6950, 'medium', 'sample'),
  ('lentil', '2026-09-01', 6640, 'medium', 'sample'),
  ('lentil', '2026-10-01', 6470, 'medium', 'sample'),
  ('lentil', '2026-11-01', 6570, 'medium', 'sample'),
  ('lentil', '2026-12-01', 6690, 'medium', 'sample'),
  ('pomegranate', '2026-07-01', 7380, 'medium', 'sample'),
  ('pomegranate', '2026-08-01', 7240, 'medium', 'sample'),
  ('pomegranate', '2026-09-01', 7370, 'medium', 'sample'),
  ('pomegranate', '2026-10-01', 7790, 'medium', 'sample'),
  ('pomegranate', '2026-11-01', 8100, 'medium', 'sample'),
  ('pomegranate', '2026-12-01', 8050, 'medium', 'sample'),
  ('banana', '2026-07-01', 1880, 'high', 'sample'),
  ('banana', '2026-08-01', 1920, 'high', 'sample'),
  ('banana', '2026-09-01', 2000, 'high', 'sample'),
  ('banana', '2026-10-01', 2030, 'high', 'sample'),
  ('banana', '2026-11-01', 1980, 'high', 'sample'),
  ('banana', '2026-12-01', 1940, 'high', 'sample'),
  ('mango', '2026-07-01', 5480, 'high', 'sample'),
  ('mango', '2026-08-01', 5540, 'high', 'sample'),
  ('mango', '2026-09-01', 5400, 'high', 'sample'),
  ('mango', '2026-10-01', 5110, 'high', 'sample'),
  ('mango', '2026-11-01', 4960, 'high', 'sample'),
  ('mango', '2026-12-01', 5010, 'high', 'sample'),
  ('grapes', '2026-07-01', 5430, 'medium', 'sample'),
  ('grapes', '2026-08-01', 5450, 'medium', 'sample'),
  ('grapes', '2026-09-01', 5400, 'medium', 'sample'),
  ('grapes', '2026-10-01', 5570, 'medium', 'sample'),
  ('grapes', '2026-11-01', 5930, 'medium', 'sample'),
  ('grapes', '2026-12-01', 6180, 'medium', 'sample'),
  ('watermelon', '2026-07-01', 1200, 'medium', 'sample'),
  ('watermelon', '2026-08-01', 1160, 'medium', 'sample'),
  ('watermelon', '2026-09-01', 1180, 'medium', 'sample'),
  ('watermelon', '2026-10-01', 1230, 'medium', 'sample'),
  ('watermelon', '2026-11-01', 1230, 'medium', 'sample'),
  ('watermelon', '2026-12-01', 1190, 'medium', 'sample'),
  ('muskmelon', '2026-07-01', 1640, 'low', 'sample'),
  ('muskmelon', '2026-08-01', 1710, 'low', 'sample'),
  ('muskmelon', '2026-09-01', 1790, 'low', 'sample'),
  ('muskmelon', '2026-10-01', 1790, 'low', 'sample'),
  ('muskmelon', '2026-11-01', 1740, 'low', 'sample'),
  ('muskmelon', '2026-12-01', 1750, 'low', 'sample'),
  ('apple', '2026-07-01', 8410, 'high', 'sample'),
  ('apple', '2026-08-01', 8490, 'high', 'sample'),
  ('apple', '2026-09-01', 8230, 'high', 'sample'),
  ('apple', '2026-10-01', 7910, 'high', 'sample'),
  ('apple', '2026-11-01', 7910, 'high', 'sample'),
  ('apple', '2026-12-01', 8130, 'high', 'sample'),
  ('orange', '2026-07-01', 4350, 'medium', 'sample'),
  ('orange', '2026-08-01', 4170, 'medium', 'sample'),
  ('orange', '2026-09-01', 4020, 'medium', 'sample'),
  ('orange', '2026-10-01', 4060, 'medium', 'sample'),
  ('orange', '2026-11-01', 4150, 'medium', 'sample'),
  ('orange', '2026-12-01', 4090, 'medium', 'sample'),
  ('papaya', '2026-07-01', 2230, 'medium', 'sample'),
  ('papaya', '2026-08-01', 2250, 'medium', 'sample'),
  ('papaya', '2026-09-01', 2370, 'medium', 'sample'),
  ('papaya', '2026-10-01', 2480, 'medium', 'sample'),
  ('papaya', '2026-11-01', 2490, 'medium', 'sample'),
  ('papaya', '2026-12-01', 2440, 'medium', 'sample'),
  ('coconut', '2026-07-01', 2840, 'medium', 'sample'),
  ('coconut', '2026-08-01', 2970, 'medium', 'sample'),
  ('coconut', '2026-09-01', 3030, 'medium', 'sample'),
  ('coconut', '2026-10-01', 2970, 'medium', 'sample'),
  ('coconut', '2026-11-01', 2900, 'medium', 'sample'),
  ('coconut', '2026-12-01', 2950, 'medium', 'sample'),
  ('cotton', '2026-07-01', 7970, 'high', 'sample'),
  ('cotton', '2026-08-01', 7840, 'high', 'sample'),
  ('cotton', '2026-09-01', 7450, 'high', 'sample'),
  ('cotton', '2026-10-01', 7170, 'high', 'sample'),
  ('cotton', '2026-11-01', 7200, 'high', 'sample'),
  ('cotton', '2026-12-01', 7290, 'high', 'sample'),
  ('jute', '2026-07-01', 4720, 'low', 'sample'),
  ('jute', '2026-08-01', 4660, 'low', 'sample'),
  ('jute', '2026-09-01', 4760, 'low', 'sample'),
  ('jute', '2026-10-01', 5070, 'low', 'sample'),
  ('jute', '2026-11-01', 5330, 'low', 'sample'),
  ('jute', '2026-12-01', 5350, 'low', 'sample'),
  ('coffee', '2026-07-01', 19450, 'medium', 'sample'),
  ('coffee', '2026-08-01', 19610, 'medium', 'sample'),
  ('coffee', '2026-09-01', 20340, 'medium', 'sample'),
  ('coffee', '2026-10-01', 20570, 'medium', 'sample'),
  ('coffee', '2026-11-01', 19960, 'medium', 'sample'),
  ('coffee', '2026-12-01', 19410, 'medium', 'sample');

CREATE TABLE public.market_live_cache (
  state text PRIMARY KEY,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  prices jsonb NOT NULL DEFAULT '[]'::jsonb
);
GRANT ALL ON public.market_live_cache TO service_role;
ALTER TABLE public.market_live_cache ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.market_live_cache IS 'Server-only cache of live mandi prices per state; no policies on purpose, only the service role reads and writes it.';

CREATE TABLE public.market_price_history (
  crop text NOT NULL,
  state text NOT NULL,
  day date NOT NULL,
  price numeric NOT NULL,
  min_price numeric,
  max_price numeric,
  markets integer NOT NULL DEFAULT 0,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (crop, state, day)
);
CREATE INDEX market_price_history_state_day_idx ON public.market_price_history (state, day);
GRANT ALL ON public.market_price_history TO service_role;
ALTER TABLE public.market_price_history ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.market_price_history IS 'Daily average live mandi price per crop and state, recorded from the data.gov.in feed; no policies on purpose, only the service role reads and writes it.';
