import { BarChart3, CloudSun, FlaskConical, Home, IndianRupee, Route, Sprout, Users, type LucideIcon } from "lucide-react";

export const NAV_ITEMS = [
  { to: "/", label: "nav.home", icon: Home },
  { to: "/how-it-works", label: "nav.how", icon: Route },
  { to: "/crop-recommendation", label: "nav.crop", icon: Sprout },
  { to: "/soil-analysis", label: "nav.soil", icon: FlaskConical },
  { to: "/weather", label: "nav.weather", icon: CloudSun },
  { to: "/mandi-prices", label: "nav.mandi", icon: IndianRupee },
  { to: "/market-analysis", label: "nav.analysis", icon: BarChart3 },
  { to: "/about", label: "nav.about", icon: Users },
] as const satisfies readonly { to: string; label: string; icon: LucideIcon }[];
