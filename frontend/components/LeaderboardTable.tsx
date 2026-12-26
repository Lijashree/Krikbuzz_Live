"use client";

import React from "react";
import { Award, Trophy } from "lucide-react";
import type { LeaderboardEntry } from "@/types";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function LeaderboardTable({
  entries,
  compact = false,
}: {
  entries: LeaderboardEntry[];
  compact?: boolean;
}) {
  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-4">
      {/* Top-3 Podium Highlight Strip (full view only) */}
      {!compact && topThree.length > 0 && (
        <div className="grid sm:grid-cols-3 gap-3">
          {topThree.map((entry) => {
            const style =
              entry.rank === 1
                ? "bg-lime-fresh text-ink-dark border-lime-deep"
                : entry.rank === 2
                ? "bg-mint-pale text-ink-dark border-sage"
                : "bg-sage text-ink-dark border-moss";

            return (
              <div
                key={`pod-${entry.user_id}`}
                className={`rounded-2xl border p-5 shadow-card flex flex-col justify-between gap-4 ${style}`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.14em]">
                    <Award className="w-4 h-4" />
                    Rank #{entry.rank}
                  </span>
                  <span className="w-9 h-9 rounded-full bg-pine text-mint-pale font-display font-bold text-xs inline-flex items-center justify-center">
                    {initials(entry.name)}
                  </span>
                </div>
                <div>
                  <p className="font-display text-lg font-bold truncate">
                    {entry.name}
                  </p>
                  <p className="font-mono text-3xl font-bold tabular-nums leading-tight mt-0.5">
                    {entry.total_points}{" "}
                    <span className="text-xs font-sans font-semibold opacity-75">
                      pts
                    </span>
                  </p>
                </div>
                <p className="text-xs font-medium opacity-80 tabular-nums">
                  {entry.correct_predictions} exact • {entry.adjacent_predictions}{" "}
                  adjacent
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Full Rankings Table */}
      <div className="rounded-2xl border border-jade/60 bg-forest text-ink-primary overflow-hidden shadow-card">
        <div className="px-5 py-3.5 bg-pine-deep border-b border-sage/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-lime-fresh" />
            <h3 className="font-display text-sm font-bold">
              Prediction Leaderboard
            </h3>
          </div>
          <span className="font-mono text-[11px] text-ink-secondary tabular-nums">
            {entries.length} ranked
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-secondary">
            No predictions ranked yet. Be the first to call an over!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[11px] font-display uppercase tracking-[0.12em] text-ink-secondary border-b border-sage/20 bg-pine/60">
                <tr>
                  <th className="py-2.5 px-4">Rank</th>
                  <th className="py-2.5 px-3">Player</th>
                  {!compact && (
                    <>
                      <th className="py-2.5 px-3 text-right">Exact</th>
                      <th className="py-2.5 px-3 text-right">Adjacent</th>
                    </>
                  )}
                  <th className="py-2.5 px-4 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage/15 tabular-nums">
                {entries.map((entry) => {
                  const badgeCls =
                    entry.rank === 1
                      ? "bg-lime-fresh text-ink-dark"
                      : entry.rank === 2
                      ? "bg-mint-pale text-ink-dark"
                      : entry.rank === 3
                      ? "bg-sage text-ink-dark"
                      : "bg-pine text-ink-secondary";

                  return (
                    <tr key={entry.user_id} className="hover:bg-pine/40">
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg font-mono text-xs font-bold ${badgeCls}`}
                        >
                          {entry.rank}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-pine border border-jade/60 text-mint-pale font-display font-bold text-[10px] inline-flex items-center justify-center shrink-0">
                            {initials(entry.name)}
                          </span>
                          <span className="font-display font-semibold text-ink-primary truncate">
                            {entry.name}
                          </span>
                        </div>
                      </td>
                      {!compact && (
                        <>
                          <td className="py-2.5 px-3 text-right font-mono text-lime-fresh">
                            {entry.correct_predictions}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-moss">
                            {entry.adjacent_predictions}
                          </td>
                        </>
                      )}
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-ink-primary">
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
    </div>
  );
}
