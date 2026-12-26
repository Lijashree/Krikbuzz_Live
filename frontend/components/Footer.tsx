import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-sage/20 bg-pine-deep text-ink-secondary">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-sage/15">
          <div className="lg:col-span-2 space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-lime-fresh text-ink-dark font-display font-bold text-sm inline-flex items-center justify-center">
                KB
              </span>
              <span className="font-display text-xl font-bold tracking-tight text-ink-primary">
                Krikbuzz
              </span>
            </Link>
            <p className="text-sm text-ink-secondary max-w-sm leading-relaxed">
              A fresh take on live cricket — real-time ball-by-ball broadcasts,
              over predictions, community chat, and database-grounded AI match
              insights.
            </p>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-lime-fresh mb-3">
              Explore
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/#live-matches"
                  className="hover:text-ink-primary transition-colors"
                >
                  Live Matches
                </Link>
              </li>
              <li>
                <Link
                  href="/matches/demo"
                  className="hover:text-ink-primary transition-colors"
                >
                  Match Centre
                </Link>
              </li>
              <li>
                <Link
                  href="/matches/demo?tab=predictions"
                  className="hover:text-ink-primary transition-colors"
                >
                  Predictions
                </Link>
              </li>
              <li>
                <Link
                  href="/matches/demo?tab=leaderboard"
                  className="hover:text-ink-primary transition-colors"
                >
                  Leaderboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-lime-fresh mb-3">
              Community
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/matches/demo?tab=chat"
                  className="hover:text-ink-primary transition-colors"
                >
                  Fan Chat
                </Link>
              </li>
              <li>
                <Link
                  href="/matches/demo?tab=ask"
                  className="hover:text-ink-primary transition-colors"
                >
                  Ask the Match
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="hover:text-ink-primary transition-colors"
                >
                  Log in
                </Link>
              </li>
              <li>
                <Link
                  href="/signup"
                  className="hover:text-ink-primary transition-colors"
                >
                  Join Krikbuzz
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary/80">
          <p>© {new Date().getFullYear()} Krikbuzz Live. Built for real-time cricket fans.</p>
          <p className="font-mono text-[11px] text-sage">
            FastAPI • PostgreSQL • Redis Pub/Sub • WebSockets • Gemini AI
          </p>
        </div>
      </div>
    </footer>
  );
}
