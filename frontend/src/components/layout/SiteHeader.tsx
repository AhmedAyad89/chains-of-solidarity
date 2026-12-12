import { Link, NavLink } from "react-router-dom";

import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="border-b border-white/10 bg-brand text-brand-foreground">
      <div className="page-shell flex h-16 items-center justify-between gap-4">
        <Link
          to="/"
          aria-label="Chains of Solidarity home"
          className="flex min-w-0 items-center gap-2 rounded-sm font-display text-sm font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-brand sm:text-base"
        >
          <span
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground sm:flex"
            aria-hidden="true"
          >
            CS
          </span>
          <span className="truncate">Chains of Solidarity</span>
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          {[
            { to: "/", label: "Map" },
            { to: "/trends", label: "Trends" },
          ].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) =>
                `rounded-md px-2 py-1.5 text-sm font-medium transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-foreground sm:px-3 ${
                  isActive ? "bg-white/10" : "text-brand-foreground/80"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <Button
            asChild
            size="sm"
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Link to="/submit">Submit an event</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
