"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import type { InningsSummary } from "@/types";

export function InningsSummaryCard({
  summary,
}: {
  summary: InningsSummary;
}) {
  return (
    <div className="rounded-2xl border border-sage/70 bg-moss text-ink-dark p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-pine text-lime-fresh inline-flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <h4 className="font-display text-sm font-bold">
            Innings {summary.innings} Summary — {summary.batting_team}
          </h4>
        </div>
        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-pine text-lime-fresh tabular-nums">
          {summary.total_runs}/{summary.wickets} ({summary.overs_notation} ov • RR{" "}
          {summary.run_rate.toFixed(2)})
        </span>
      </div>
      <ul className="space-y-1.5 text-sm text-ink-dark/90 list-disc list-inside leading-relaxed">
        {summary.highlights.map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ul>
    </div>
  );
}
