"use client";

import React from "react";
import { Trophy } from "lucide-react";
import type { LeaderboardEntry } from "@/types";

export function LeaderboardTable({
  entries,
}: {
  entries: LeaderboardEntry[];
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-navy-850/70 overflow-hidden">
      <div className="px-4 py-3 bg-navy-800/80 border-b border-slate-800 flex items-center gap-2">
        <Trophy className="w-4 h-4 text-amber-400" />
        <h3 className="text-sm font-bold text-white">Prediction Leaderboard</h3>
      </div>

      {entries.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-400">
          No predictions ranked yet. Be the first to predict an over!
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800 bg-navy-900/40">
              <tr>
                <th className="py-2.5 px-4">Rank</th>
                <th className="py-2.5 px-3">Player</th>
                <th className="py-2.5 px-3 text-right">Exact</th>
                <th className="py-2.5 px-3 text-right">Adjacent</th>
                <th className="py-2.5 px-4 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 tabular-nums">
              {entries.map((entry) => {
                const rankBadge =
                  entry.rank === 1
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : entry.rank === 2
                    ? "bg-slate-400/20 text-slate-200 border-slate-400/40"
                    : entry.rank === 3
                    ? "bg-orange-500/20 text-orange-300 border-orange-500/40"
                    : "bg-navy-900 text-slate-400 border-slate-700";

                return (
                  <tr key={entry.user_id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border text-xs font-extrabold ${rankBadge}`}
                      >
                        {entry.rank}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-white">
                      {entry.name}
                    </td>
                    <td className="py-2.5 px-3 text-right text-pitch-400">
                      {entry.correct_predictions}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300">
                      {entry.adjacent_predictions}
                    </td>
                    <td className="py-2.5 px-4 text-right font-extrabold text-white">
                      {entry.total_points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
