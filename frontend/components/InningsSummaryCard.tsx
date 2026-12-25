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
    <div className="rounded-xl border border-pitch-500/30 bg-gradient-to-br from-pitch-500/10 to-navy-850 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-pitch-400" />
          <h4 className="text-sm font-bold text-white">
            Innings {summary.innings} Summary — {summary.batting_team}
          </h4>
        </div>
        <span className="text-xs font-bold text-pitch-300 tabular-nums">
          {summary.total_runs}/{summary.wickets} ({summary.overs_notation} ov •
          RR {summary.run_rate.toFixed(2)})
        </span>
      </div>
      <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside leading-relaxed">
        {summary.highlights.map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ul>
    </div>
  );
}
