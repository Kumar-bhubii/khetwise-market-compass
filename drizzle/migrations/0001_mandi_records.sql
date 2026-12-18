-- Individual mandi price reports from the data.gov.in (AGMARKNET) daily feed.
CREATE TABLE public.mandi_records (
  arrival_date date NOT NULL,
  state text NOT NULL,
  district text NOT NULL,
  market text NOT NULL,
  commodity text NOT NULL,
  variety text NOT NULL DEFAULT '',
  grade text NOT NULL DEFAULT '',
  min_price numeric,
  max_price numeric,
  modal_price numeric NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (arrival_date, state, district, market, commodity, variety, grade)
);
CREATE INDEX mandi_records_day_commodity_idx ON public.mandi_records (arrival_date, commodity);
GRANT ALL ON public.mandi_records TO service_role;
ALTER TABLE public.mandi_records ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.mandi_records IS 'Mandi price reports exactly as retrieved from data.gov.in; no policies on purpose, only the service role reads and writes it.';

-- Filter choices and a price summary for one market day, computed over every matching report.
CREATE FUNCTION public.mandi_facets(p_day date, p_state text, p_district text, p_q text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'states', (SELECT coalesce(jsonb_agg(s ORDER BY s), '[]'::jsonb) FROM (SELECT DISTINCT state AS s FROM public.mandi_records WHERE arrival_date = p_day) a),
    'districts', (SELECT coalesce(jsonb_agg(d ORDER BY d), '[]'::jsonb) FROM (SELECT DISTINCT district AS d FROM public.mandi_records WHERE arrival_date = p_day AND p_state <> '' AND state = p_state) b),
    'commodities', (SELECT coalesce(jsonb_agg(c ORDER BY c), '[]'::jsonb) FROM (SELECT DISTINCT commodity AS c FROM public.mandi_records WHERE arrival_date = p_day AND (p_state = '' OR state = p_state)) c),
    'summary', (
      SELECT jsonb_build_object(
        'records', count(*),
        'markets', count(DISTINCT (state, district, market)),
        'commodities', count(DISTINCT commodity),
        'min', min(modal_price),
        'max', max(modal_price),
        'avg', round(avg(modal_price))
      )
      FROM public.mandi_records
      WHERE arrival_date = p_day
        AND (p_state = '' OR state = p_state)
        AND (p_district = '' OR district = p_district)
        AND (p_q = '' OR commodity ILIKE '%' || p_q || '%')
    )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.mandi_facets(date, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mandi_facets(date, text, text, text) TO service_role;