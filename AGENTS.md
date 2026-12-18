<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Crop prediction runs from the exported Random Forest in `src/lib/ml/forest.json` inside a server function; `ML_API_URL` optionally routes it to the FastAPI service in `ml-service/`. Why: the app must work without a hosted Python service.
- `ml-service/` is reference source for the separately hosted Python API and is not part of the web build; its trained model binary is rebuilt with `train.py`, not committed. Why: keeps large binaries out of the repository.
- Recommendation scoring rules live in `src/lib/agri/engine.ts` and are covered by `src/test/engine.test.ts`. Why: the model/market weighting is a business rule.
- Live mandi prices are fetched in `src/lib/agri/market.server.ts` and reused from the service-role-only `market_live_cache` table; page views never call data.gov.in directly while the cache is fresh. Why: the feed is slow and rate-limited.
- The final score is a weighted mean of six layers (model, region, weather, soil, market, profit) in `src/lib/agri/scoring.ts`; a layer without data is left out, never scored as zero, and the model alone decides which crops are candidates. Why: missing data must not mislead, and inputs the model already reads must not be double-counted.
- Each layer is a pure module in `src/lib/agri/` returning `Msg` keys, not sentences; all visible text lives in `src/lib/i18n/{en,hi,bn}.ts`. Why: results, saved history and the PDF must follow the chosen language, and `src/test/i18n.test.ts` fails on a missing key.
- Market figures carry their origin (live, recorded, estimate, sample) to the screen; live prices are stored per day in `market_price_history` and forecasts use them only after 14 days. Why: nothing may be presented as live or forecast data that is not.
- The PDF report is rendered in the browser from DOM blocks (`html2canvas-pro` + `jspdf`). Why: the browser shapes Hindi and Bengali text correctly, which PDF text drawing does not.
- Sign-in runs on Lovable Cloud accounts (email + password with email confirmation, Google, Lovable); `src/hooks/use-auth.tsx` wraps the Cloud session, and a farmer's profile row is created by the `on_auth_user_created` database trigger. Why: every owner-only table is keyed on the Cloud account id.
- Each function has its own route (`/`, `/how-it-works`, `/crop-recommendation`, `/soil-analysis`, `/weather`, `/mandi-prices`, `/market-analysis`, `/about`); the header, footer and the single sign-in window live in `src/routes/__root.tsx`, and the page list is `src/components/layout/nav.ts`. Why: the owner wants separate pages, not sections of one long page.
- Individual mandi reports from data.gov.in are stored in the service-role-only `mandi_records` table by `storeRecords` in `market.server.ts` and read with filters and paging in `src/lib/agri/mandi.server.ts`; the Mandi Prices and Market Analysis pages never read sample prices. Why: those pages may show only what the feed returned, marked live, cached or unavailable.
- The live weather lookup is `src/lib/agri/weather-live.ts`, fetch-only so it runs on the server and in the browser; screens call `loadWeather` in `src/lib/agri/weather-client.ts` (server first, then the browser, then the last reading stored on the device, returned as "cached"). Why: weather must stay reachable when the server cannot reach Open-Meteo, and a stored reading may never be shown as live.
- Motion is CSS utilities in `src/styles.css` plus `Reveal` and `CountUp` in `src/components/layout/Motion.tsx`; no animation library, and every animation is switched off under `prefers-reduced-motion`. Why: keeps pages light and reduced-motion handling in one place.
