import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { useAuth } from "@/hooks/use-auth";

interface AuthDialogValue {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const AuthDialogContext = createContext<AuthDialogValue | null>(null);

/** One sign-in window for the whole site; any page can open it. */
export function AuthDialogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  useEffect(() => {
    if (user) setOpen(false);
  }, [user]);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return (
    <AuthDialogContext.Provider value={value}>
      {children}
      <AuthDialog open={open} onOpenChange={setOpen} />
    </AuthDialogContext.Provider>
  );
}

export function useAuthDialog(): AuthDialogValue {
  const value = useContext(AuthDialogContext);
  if (!value) throw new Error("useAuthDialog must be used inside AuthDialogProvider");
  return value;
}
