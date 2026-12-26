"use client";

import React, { useState } from "react";
import type { InningsScoreboard } from "@/types";

export function Scorecard({
  scoreboards,
}: {
  scoreboards: InningsScoreboard[];
}) {
  const [selectedIdx, setSelectedIdx] = useState(
    Math.max(0, scoreboards.length - 1)
  );
  const sb = scoreboards[selectedIdx] || scoreboards[0];

  if (!sb) {
    return (
      <div className="rounded-2xl border border-jade/40 bg-forest p-10 text-center text-ink-secondary text-sm">
        Scorecard will populate as soon as the first delivery is bowled.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {scoreboards.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {scoreboards.map((inn, idx) => (
            <button
              key={inn.innings}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`px-4 py-2 rounded-xl font-display text-sm font-semibold transition-colors border ${
                idx === selectedIdx
                  ? "bg-lime-fresh border-lime-deep text-ink-dark"
                  : "bg-forest border-jade/50 text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Inn {inn.innings}: {inn.batting_team} ({inn.runs}/{inn.wickets})
            </button>
          ))}
        </div>
      )}

      {/* Batting Table — Pale Mint Editorial Surface */}
      <div className="rounded-2xl border border-sage/70 bg-mint-pale text-ink-dark overflow-hidden shadow-card">
        <div className="px-5 py-3.5 bg-pine text-ink-primary flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold">
            {sb.batting_team} Batting
          </h3>
          <span className="font-mono text-xs font-bold text-lime-fresh tabular-nums">
            {sb.runs}/{sb.wickets} ({sb.overs} ov • RR {sb.run_rate.toFixed(2)})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] font-display uppercase tracking-[0.12em] text-ink-dark-muted border-b border-pine/15 bg-moss/55">
              <tr>
                <th className="py-3 px-5">Batter</th>
                <th className="py-3 px-3 text-right">R</th>
                <th className="py-3 px-3 text-right">B</th>
                <th className="py-3 px-3 text-right">4s</th>
                <th className="py-3 px-3 text-right">6s</th>
                <th className="py-3 px-5 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pine/10 tabular-nums">
              {sb.batters.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-dark-muted">
                    Waiting for first delivery...
                  </td>
                </tr>
              ) : (
                sb.batters.map((b) => (
                  <tr
                    key={b.name}
                    className={
                      b.is_striker || b.is_non_striker
                        ? "bg-lime-fresh/25"
                        : "hover:bg-moss/30"
                    }
                  >
                    <td className="py-3 px-5">
                      <span className="font-display font-bold text-ink-dark">
                        {b.name}
                        {b.is_striker ? " *" : ""}
                      </span>
                      <p className="text-xs text-ink-dark-muted">
                        {b.is_out ? b.dismissal : "not out"}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-ink-dark">
                      {b.runs}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-ink-dark-muted">
                      {b.balls}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-ink-dark-muted">
                      {b.fours}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-ink-dark-muted">
                      {b.sixes}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-ink-dark">
                      {b.strike_rate.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-pine/15 bg-moss/50 text-xs text-ink-dark-muted flex flex-wrap justify-between gap-2 tabular-nums">
          <span>
            Extras:{" "}
            <strong className="font-mono text-ink-dark">
              {sb.extras_total}
            </strong>{" "}
            (W {sb.extras_breakdown.wide ?? 0}, NB{" "}
            {sb.extras_breakdown.no_ball ?? 0}, B {sb.extras_breakdown.bye ?? 0}
            , LB {sb.extras_breakdown.leg_bye ?? 0})
          </span>
          <span>
            Total:{" "}
            <strong className="font-mono text-ink-dark">
              {sb.runs}/{sb.wickets}
            </strong>{" "}
            in {sb.overs} ov
          </span>
        </div>
      </div>

      {/* Bowling Table — Forest Green Surface */}
      <div className="rounded-2xl border border-jade/60 bg-forest text-ink-primary overflow-hidden shadow-card">
        <div className="px-5 py-3.5 bg-pine-deep border-b border-sage/20">
          <h3 className="font-display text-sm font-bold">
            {sb.bowling_team} Bowling
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] font-display uppercase tracking-[0.12em] text-ink-secondary border-b border-sage/20 bg-pine/60">
              <tr>
                <th className="py-3 px-5">Bowler</th>
                <th className="py-3 px-3 text-right">O</th>
                <th className="py-3 px-3 text-right">M</th>
                <th className="py-3 px-3 text-right">R</th>
                <th className="py-3 px-3 text-right">W</th>
                <th className="py-3 px-5 text-right">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage/15 tabular-nums">
              {sb.bowlers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-secondary">
                    Waiting for first delivery...
                  </td>
                </tr>
              ) : (
                sb.bowlers.map((bw) => (
                  <tr key={bw.name} className="hover:bg-pine/40">
                    <td className="py-3 px-5 font-display font-semibold text-ink-primary">
                      {bw.name}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-ink-secondary">
                      {bw.overs}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-ink-secondary">
                      {bw.maidens}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-ink-secondary">
                      {bw.runs}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-lime-fresh">
                      {bw.wickets}
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-ink-primary">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fall of Wickets — Soft Moss Card */}
      {sb.fall_of_wickets.length > 0 && (
        <div className="rounded-2xl border border-sage/70 bg-moss text-ink-dark p-5">
          <h4 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-forest mb-2">
            Fall of Wickets
          </h4>
          <p className="text-xs sm:text-sm leading-relaxed font-medium">
            {sb.fall_of_wickets.join("  •  ")}
          </p>
        </div>
      )}
    </div>
  );
}
