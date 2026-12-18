/** WMO weather interpretation codes, as Open-Meteo reports them, grouped into what a farmer sees. */
export type WeatherKind =
  | "clear" | "mainlyClear" | "partlyCloudy" | "overcast" | "fog" | "drizzle" | "freezingDrizzle"
  | "rainLight" | "rain" | "rainHeavy" | "freezingRain" | "snow" | "showers" | "showersHeavy"
  | "snowShowers" | "thunder" | "thunderHail" | "unknown";

export function weatherKind(code: number | null | undefined): WeatherKind {
  switch (code) {
    case 0: return "clear";
    case 1: return "mainlyClear";
    case 2: return "partlyCloudy";
    case 3: return "overcast";
    case 45: case 48: return "fog";
    case 51: case 53: case 55: return "drizzle";
    case 56: case 57: return "freezingDrizzle";
    case 61: return "rainLight";
    case 63: return "rain";
    case 65: return "rainHeavy";
    case 66: case 67: return "freezingRain";
    case 71: case 73: case 75: case 77: return "snow";
    case 80: case 81: return "showers";
    case 82: return "showersHeavy";
    case 85: case 86: return "snowShowers";
    case 95: return "thunder";
    case 96: case 99: return "thunderHail";
    default: return "unknown";
  }
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
/** Eight-point compass name of the direction the wind blows from. */
export function compassPoint(degrees: number): (typeof COMPASS)[number] {
  return COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8] ?? "N";
}
