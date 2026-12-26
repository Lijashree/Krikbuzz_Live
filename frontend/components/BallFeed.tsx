"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import type { BallEvent } from "@/types";

function eventAppearance(ball: BallEvent): {
  label: string;
  circle: string;
  card: string;
  meta: string;
  body: string;
  tag: string | null;
} {
  if (ball.wicket) {
    return {
      label: "W",
      circle: "bg-cricket-ball text-ink-primary font-bold",
      card: "bg-cricket-ball-soft border-cricket-ball/50 text-ink-dark",
      meta: "text-cricket-ball",
      body: "text-ink-dark font-medium",
      tag: ball.wicket_type ? ball.wicket_type.replace("_", " ") : "WICKET",
    };
  }
  if (ball.batter_runs === 6) {
    return {
      label: "6",
      circle: "bg-lime-fresh text-ink-dark font-bold ring-2 ring-pine/15",
      card: "bg-mint-pale border-lime-deep text-ink-dark",
      meta: "text-forest",
      body: "text-ink-dark font-medium",
      tag: "SIX",
    };
  }
  if (ball.batter_runs === 4) {
    return {
      label: "4",
      circle: "bg-cricket-boundary text-ink-dark font-bold",
      card: "bg-mint-pale border-cricket-boundary/70 text-ink-dark",
      meta: "text-cricket-boundary-dark",
      body: "text-ink-dark",
      tag: "FOUR",
    };
  }
  if (ball.extra_type) {
    return {
      label:
        ball.extra_type === "wide"
          ? `${ball.extra_runs}Wd`
          : ball.extra_type === "no_ball"
          ? `${ball.batter_runs}Nb`
          : ball.extra_type === "bye"
          ? `${ball.extra_runs}B`
          : `${ball.extra_runs}Lb`,
      circle: "bg-cricket-extra text-cricket-extra-dark font-semibold",
      card: "bg-forest border-jade/60 text-ink-primary",
      meta: "text-cricket-extra",
      body: "text-ink-primary/95",
      tag: ball.extra_type.replace("_", " "),
    };
  }
  if (ball.total_runs === 0) {
    return {
      label: "•",
      circle: "bg-pine-deep text-ink-secondary border border-jade/50",
      card: "bg-pine-soft/90 border-jade/40 text-ink-primary",
      meta: "text-ink-secondary",
      body: "text-ink-primary/85",
      tag: null,
    };
  }
  return {
    label: String(ball.total_runs),
    circle: "bg-moss text-ink-dark font-bold",
    card: "bg-forest border-jade/50 text-ink-primary",
    meta: "text-lime-fresh",
    body: "text-ink-primary/95",
    tag: null,
  };
}

export function BallFeed({ balls }: { balls: BallEvent[] }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  if (ordered.length === 0) {
    return (
      <div className="rounded-2xl border border-jade/40 bg-forest p-10 text-center text-ink-secondary text-sm">
        No deliveries recorded yet. Live ball-by-ball commentary will stream in
        here automatically.
      </div>
    );
  }

  return (
    <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
      {ordered.map((ball) => {
        const ui = eventAppearance(ball);
        const isLightCard =
          ball.wicket || ball.batter_runs === 6 || ball.batter_runs === 4;

        return (
          <article
            key={`${ball.match_id}-${ball.seq}`}
            className={`animate-slide-in rounded-2xl border p-4 transition-colors flex items-start gap-4 ${ui.card}`}
          >
            {/* Over & event circle */}
            <div className="flex flex-col items-center shrink-0 w-12 gap-1">
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center font-mono text-xs tabular-nums ${ui.circle}`}
              >
                {ui.label}
              </span>
              <span
                className={`font-mono text-[11px] font-semibold tabular-nums ${
                  isLightCard ? "text-ink-dark-muted" : "text-ink-secondary"
                }`}
              >
                {ball.over}.{ball.ball}
              </span>
            </div>

            {/* Editorial description */}
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm font-bold leading-tight">
                    {ball.bowler} to {ball.striker}
                  </p>
                  {ui.tag && (
                    <span
                      className={`text-[10px] font-display font-bold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full ${
                        ball.wicket
                          ? "bg-cricket-ball text-ink-primary"
                          : ball.batter_runs === 6
                          ? "bg-pine text-lime-fresh"
                          : ball.batter_runs === 4
                          ? "bg-cricket-boundary text-ink-dark"
                          : "bg-cricket-extra text-cricket-extra-dark"
                      }`}
                    >
                      {ui.tag}
                    </span>
                  )}
                </div>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isLightCard ? "text-ink-dark-muted" : "text-ink-secondary"
                  }`}
                >
                  Inn {ball.innings} • #{ball.seq}
                </span>
              </div>

              {ball.commentary ? (
                <p className={`text-sm leading-relaxed flex items-start gap-2 ${ui.body}`}>
                  <Sparkles
                    className={`w-3.5 h-3.5 shrink-0 mt-1 ${ui.meta}`}
                  />
                  <span>{ball.commentary}</span>
                </p>
              ) : (
                <p
                  className={`text-xs italic ${
                    isLightCard ? "text-ink-dark-muted" : "text-ink-secondary"
                  }`}
                >
                  Generating verified commentary...
                </p>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
