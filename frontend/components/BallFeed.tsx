"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import type { BallEvent } from "@/types";

function deliveryChip(ball: BallEvent): { label: string; cls: string } {
  if (ball.wicket) {
    return { label: "W", cls: "bg-red-500 text-white" };
  }
  if (ball.extra_type === "wide") {
    return { label: `${ball.extra_runs}Wd`, cls: "bg-sky-500/25 text-sky-300 border border-sky-500/40" };
  }
  if (ball.extra_type === "no_ball") {
    return { label: `${ball.batter_runs}+Nb`, cls: "bg-sky-500/25 text-sky-300 border border-sky-500/40" };
  }
  if (ball.batter_runs === 6) {
    return { label: "6", cls: "bg-purple-500 text-white" };
  }
  if (ball.batter_runs === 4) {
    return { label: "4", cls: "bg-amber-500 text-navy-950" };
  }
  if (ball.total_runs === 0) {
    return { label: "0", cls: "bg-slate-700 text-slate-300" };
  }
  return {
    label: String(ball.total_runs),
    cls: "bg-pitch-500/20 text-pitch-300 border border-pitch-500/40",
  };
}

export function BallFeed({ balls }: { balls: BallEvent[] }) {
  const ordered = [...balls].sort((a, b) => b.seq - a.seq);

  if (ordered.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-navy-850/60 p-8 text-center text-slate-400 text-sm">
        No deliveries recorded yet. Live ball-by-ball commentary will appear here automatically.
      </div>
    );
  }

  return (
    <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
      {ordered.map((ball) => {
        const chip = deliveryChip(ball);
        return (
          <div
            key={`${ball.match_id}-${ball.seq}`}
            className="animate-slide-in rounded-xl border border-slate-800/90 bg-navy-850/80 hover:border-slate-700 p-3.5 transition-colors flex items-start gap-3.5"
          >
            <div className="flex flex-col items-center shrink-0 w-12">
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums ${chip.cls}`}
              >
                {chip.label}
              </span>
              <span className="mt-1 text-[11px] font-semibold text-slate-400 tabular-nums">
                {ball.over}.{ball.ball}
              </span>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <p className="text-xs font-semibold text-slate-200">
                  {ball.bowler} to{" "}
                  <span className="text-white">{ball.striker}</span>
                  {ball.extra_type && (
                    <span className="ml-2 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                      {ball.extra_type.replace("_", " ")}
                    </span>
                  )}
                  {ball.wicket && (
                    <span className="ml-2 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-red-500/20 text-red-300">
                      {ball.wicket_type?.replace("_", " ") || "OUT"}
                    </span>
                  )}
                </p>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  Inn {ball.innings} • #{ball.seq}
                </span>
              </div>

              {ball.commentary ? (
                <p className="text-sm text-slate-300 leading-relaxed flex items-start gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-pitch-400 shrink-0 mt-1" />
                  <span>{ball.commentary}</span>
                </p>
              ) : (
                <p className="text-xs text-slate-500 italic">
                  Generating verified AI commentary...
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
