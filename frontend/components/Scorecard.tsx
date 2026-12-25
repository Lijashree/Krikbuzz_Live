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
      <div className="rounded-xl border border-slate-800 bg-navy-850/60 p-8 text-center text-slate-400 text-sm">
        Scorecard will populate as soon as the first delivery is bowled.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {scoreboards.length > 1 && (
        <div className="flex gap-2">
          {scoreboards.map((inn, idx) => (
            <button
              key={inn.innings}
              onClick={() => setSelectedIdx(idx)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors border ${
                idx === selectedIdx
                  ? "bg-pitch-500/15 border-pitch-500/50 text-pitch-300"
                  : "bg-navy-850 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              Inn {inn.innings}: {inn.batting_team} ({inn.runs}/{inn.wickets})
            </button>
          ))}
        </div>
      )}

      {/* Batting Table */}
      <div className="rounded-xl border border-slate-800 bg-navy-850/70 overflow-hidden">
        <div className="px-4 py-3 bg-navy-800/80 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            {sb.batting_team} Batting
          </h3>
          <span className="text-xs font-semibold text-pitch-400 tabular-nums">
            {sb.runs}/{sb.wickets} ({sb.overs} ov • RR {sb.run_rate.toFixed(2)})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800/80 bg-navy-900/40">
              <tr>
                <th className="py-2.5 px-4">Batter</th>
                <th className="py-2.5 px-3 text-right">R</th>
                <th className="py-2.5 px-3 text-right">B</th>
                <th className="py-2.5 px-3 text-right">4s</th>
                <th className="py-2.5 px-3 text-right">6s</th>
                <th className="py-2.5 px-4 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 tabular-nums">
              {sb.batters.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Waiting for first delivery...
                  </td>
                </tr>
              ) : (
                sb.batters.map((b) => (
                  <tr key={b.name} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            b.is_striker || b.is_non_striker
                              ? "text-pitch-300"
                              : "text-slate-200"
                          }`}
                        >
                          {b.name}
                          {b.is_striker ? " *" : ""}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {b.is_out ? b.dismissal : "not out"}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-white">
                      {b.runs}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {b.balls}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {b.fours}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {b.sixes}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-300">
                      {b.strike_rate.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-slate-800/80 bg-navy-900/40 text-xs text-slate-400 flex flex-wrap justify-between gap-2 tabular-nums">
          <span>
            Extras:{" "}
            <strong className="text-slate-200">{sb.extras_total}</strong> (W{" "}
            {sb.extras_breakdown.wide ?? 0}, NB{" "}
            {sb.extras_breakdown.no_ball ?? 0}, B {sb.extras_breakdown.bye ?? 0}
            , LB {sb.extras_breakdown.leg_bye ?? 0})
          </span>
          <span>
            Total:{" "}
            <strong className="text-white">
              {sb.runs}/{sb.wickets}
            </strong>{" "}
            in {sb.overs} ov
          </span>
        </div>
      </div>

      {/* Bowling Table */}
      <div className="rounded-xl border border-slate-800 bg-navy-850/70 overflow-hidden">
        <div className="px-4 py-3 bg-navy-800/80 border-b border-slate-800">
          <h3 className="text-sm font-bold text-white">
            {sb.bowling_team} Bowling
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800/80 bg-navy-900/40">
              <tr>
                <th className="py-2.5 px-4">Bowler</th>
                <th className="py-2.5 px-3 text-right">O</th>
                <th className="py-2.5 px-3 text-right">M</th>
                <th className="py-2.5 px-3 text-right">R</th>
                <th className="py-2.5 px-3 text-right">W</th>
                <th className="py-2.5 px-4 text-right">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 tabular-nums">
              {sb.bowlers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Waiting for first delivery...
                  </td>
                </tr>
              ) : (
                sb.bowlers.map((bw) => (
                  <tr key={bw.name} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-semibold text-slate-200">
                      {bw.name}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {bw.overs}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {bw.maidens}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-300">
                      {bw.runs}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-pitch-400">
                      {bw.wickets}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-300">
                      {bw.economy.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {sb.fall_of_wickets.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-navy-850/60 p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Fall of Wickets
          </h4>
          <p className="text-xs text-slate-300 leading-relaxed">
            {sb.fall_of_wickets.join("  •  ")}
          </p>
        </div>
      )}
    </div>
  );
}
