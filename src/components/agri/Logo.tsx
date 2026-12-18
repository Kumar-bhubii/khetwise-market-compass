import { Link } from "@tanstack/react-router";

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link to="/" className="group inline-flex items-center gap-2.5" aria-label="AgriSmart home">
      <span className={`grid size-9 place-items-center rounded-xl transition-transform group-hover:-rotate-3 ${inverse ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"}`}>
        <svg aria-hidden="true" viewBox="0 0 32 32" className="size-6" fill="none">
          <path d="M16 26V14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 17C9 17 6 12.8 6 6c7 0 10 4.2 10 11Z" fill="currentColor" opacity=".9" />
          <path d="M16 20c7 0 10-4.2 10-11-7 0-10 4.2-10 11Z" fill="currentColor" opacity=".65" />
        </svg>
      </span>
      <span className={`text-xl font-bold tracking-[-0.04em] ${inverse ? "text-primary-foreground" : "text-foreground"}`}>
        Agri<span className={inverse ? "text-accent" : "text-primary"}>Smart</span>
      </span>
    </Link>
  );
}
