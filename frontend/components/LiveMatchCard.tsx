"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Radio, Activity } from "lucide-react";
import type { MatchListItem } from "@/types";

export function LiveMatchCard({ match }: { match: MatchListItem }) {
  const isLive = match.status === "live";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-700/80 bg-gradient-to-br from-navy-800 via-navy-850 to-navy-900 p-6 shadow-2xl shadow-black/40">
      <div className="absolute -right-16 -top-16 w-48 h-48 rounded-full bg-pitch-500/10 blur-3xl pointer-events-none" />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
              isLive
                ? "bg-red-500/15 border-red-500/40 text-red-400"
                : "bg-slate-700/40 border-slate-600/50 text-slate-300"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isLive ? "bg-red-500 animate-pulse-dot" : "bg-slate-400"
              }`}
            />
            {match.status}
          </span>
          <span className="text-xs font-medium text-slate-400">
            T20 • Innings {match.current_innings} • Match ID:{" "}
            <span className="font-mono text-slate-300">{match.id}</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-pitch-400">
          <Activity className="w-3.5 h-3.5" />
          Cycle #{match.cycle_number}
        </span>
      </div>

      <div className="grid sm:grid-cols-[1fr_auto_1fr] items-center gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-400 mb-1">
            {match.batting_team === match.team_a ? "Batting Now" : "Team A"}
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-white">
            {match.team_a}
          </h3>
          {match.batting_team === match.team_a && (
            <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-3xl sm:text-4xl font-extrabold text-pitch-400">
                {match.current_score}/{match.current_wickets}
              </span>
              <span className="text-sm text-slate-300">
                ({match.current_overs} ov)
              </span>
            </div>
          )}
        </div>

        <div className="hidden sm:flex flex-col items-center justify-center px-3">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
            VS
          </span>
        </div>

        <div className="sm:text-right">
          <p className="text-xs uppercase tracking-wider text-slate-400 mb-1">
            {match.batting_team === match.team_b ? "Batting Now" : "Team B"}
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-white">
            {match.team_b}
          </h3>
          {match.batting_team === match.team_b && (
            <div className="mt-1 flex sm:justify-end items-baseline gap-2.5 tabular-nums">
              <span className="text-3xl sm:text-4xl font-extrabold text-pitch-400">
                {match.current_score}/{match.current_wickets}
              </span>
              <span className="text-sm text-slate-300">
                ({match.current_overs} ov)
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-700/60">
        <div className="flex flex-wrap items-center gap-5 text-sm tabular-nums">
          <div>
            <span className="text-slate-400 mr-1.5">CRR:</span>
            <span className="font-semibold text-white">
              {match.run_rate.toFixed(2)}
            </span>
          </div>
          {match.target !== null && (
            <div>
              <span className="text-slate-400 mr-1.5">Target:</span>
              <span className="font-semibold text-amber-300">
                {match.target}
              </span>
            </div>
          )}
          <div>
            <span className="text-slate-400 mr-1.5">Latest Seq:</span>
            <span className="font-mono text-slate-200">#{match.latest_seq}</span>
          </div>
        </div>

        <Link
          href={`/matches/${encodeURIComponent(match.id)}`}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pitch-500 hover:bg-pitch-400 text-navy-950 font-bold text-sm transition-all shadow-lg shadow-pitch-500/25"
        >
          <Radio className="w-4 h-4" />
          Watch Live
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
