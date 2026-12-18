import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
}

function toUser(session: Session | null): AuthUser | null {
  const user = session?.user;
  if (!user) return null;
  const meta = user.user_metadata as Record<string, unknown>;
  const name = meta["full_name"] ?? meta["name"];
  return { id: user.id, email: user.email ?? null, name: typeof name === "string" && name ? name : null };
}

/** The signed-in farmer, read from the Lovable Cloud session. Only `id` is always present. */
export function useAuth(): { user: AuthUser | null; loading: boolean } {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function apply(session: Session | null) {
      const next = toUser(session);
      // Keep the same object while nothing changed, so effects keyed on the user do not re-run.
      setUser((current) =>
        current && next && current.id === next.id && current.email === next.email && current.name === next.name ? current : next,
      );
      setLoading(false);
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    void supabase.auth.getSession().then(({ data: current }) => apply(current.session));
    return () => data.subscription.unsubscribe();
  }, []);

  return { user, loading };
}
