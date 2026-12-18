/** Server entry for the live weather lookup; the lookup itself also runs in the browser as a fallback. */
export { fetchWeather, type WeatherQuery } from "./weather-live";
export type { WeatherData, WeatherDay, WeatherResult } from "./types";
