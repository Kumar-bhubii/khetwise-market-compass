import { useEffect, useState, type ReactNode } from "react";

/** Charts measure their box in the browser, so they are drawn after the page has loaded there. */
export function ClientOnlyChart({ className, children }: { className: string; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <div className={className}>{ready ? children : null}</div>;
}
