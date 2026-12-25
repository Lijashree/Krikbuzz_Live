"use client";

import React from "react";
import { Flame, TrendingUp, Target } from "lucide-react";
import { ConnectionBadge } from "./ConnectionBadge";
import type { BallEvent, ConnectionState, MatchDetail } from "@/types";

interface ScoreHeaderProps {
  match: MatchDetail;
  wsStatus: ConnectionState;
  lastSeq: number;
  reconnectAttempt: number;
  latestBall: BallEvent | null;
}

function ballBadgeStyle(ball: BallEvent): { label: string; cls: string } {
  if (ball.wicket) {
    return {
      label: "WICKET",
      cls: "bg-red-500/20 border-red-500/50 text-red-300",
    };
  }
  if (ball.batter_runs === 6) {
    return {
      label: "SIX • 6",
      cls: "bg-purple-500/20 border-purple-500/50 text-purple-200",
    };
  }
  if (ball.batter_runs === 4) {
    return {
      label: "FOUR • 4",
      cls: "bg-amber-500/20 border-amber-500/50 text-amber-200",
    };
  }
  if (ball.extra_type === "wide") {
    return {
      label: `WIDE +${ball.extra_runs}`,
      cls: "bg-sky-500/20 border-sky-500/40 text-sky-200",
    };
  }
  if (ball.extra_type === "no_ball") {
    return {
      label: `NO BALL +${ball.total_runs}`,
      cls: "bg-sky-500/20 border-sky-500/40 text-sky-200",
    };
  }
  return {
    label: `${ball.total_runs} RUN${ball.total_runs === 1 ? "" : "S"}`,
    cls: "bg-slate-700/60 border-slate-600/60 text-slate-200",
  };
}

export function ScoreHeader({
  match,
  wsStatus,
  lastSeq,
  reconnectAttempt,
  latestBall,
}: ScoreHeaderProps) {
  const sb = match.current_scoreboard;
  const recentOver = sb?.over_summaries[sb.over_summaries.length - 1];
  const badge = latestBall ? ballBadgeStyle(latestBall) : null;

  return (
    <section className="rounded-2xl border border-slate-700/80 bg-gradient-to-br from-navy-800 via-navy-850 to-navy-900 p-5 sm:p-6 shadow-2xl shadow-black/40 relative overflow-hidden">
      <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-pitch-500/10 blur-3xl pointer-events-none" />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 relative">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/40 text-red-400 text-xs font-bold uppercase tracking-wider">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse-dot" />
            {match.status}
          </span>
          <span className="text-xs font-medium text-slate-400">
            {match.team_a} vs {match.team_b} • Innings {match.current_innings} of 2
          </span>
        </div>

        <ConnectionBadge
          status={wsStatus}
          lastSeq={lastSeq}
          reconnectAttempt={reconnectAttempt}
        />
      </div>

      <div className="grid lg:grid-cols-[1fr_auto] gap-6 items-center relative">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-pitch-400 mb-1">
            {sb?.batting_team || match.team_a} Batting
          </p>
          <div className="flex flex-wrap items-baseline gap-4 tabular-nums">
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white">
              {sb?.runs ?? 0}
              <span className="text-slate-400 font-bold">/</span>
              {sb?.wickets ?? 0}
            </h1>
            <span className="text-lg sm:text-xl font-semibold text-slate-300">
              ({sb?.overs ?? "0.0"} / {match.total_overs} ov)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-sm tabular-nums">
            <div className="inline-flex items-center gap-1.5 text-slate-300">
              <TrendingUp className="w-4 h-4 text-pitch-400" />
              CRR:{" "}
              <span className="font-bold text-white">
                {(sb?.run_rate ?? 0).toFixed(2)}
              </span>
            </div>
            {match.target !== null && (
              <div className="inline-flex items-center gap-1.5 text-amber-300">
                <Target className="w-4 h-4" />
                Target: <span className="font-bold">{match.target}</span>
                {match.required_runs !== null && match.required_runs > 0 && (
                  <span className="text-slate-300">
                    (Need {match.required_runs} • RRR{" "}
                    {(match.required_run_rate ?? 0).toFixed(2)})
                  </span>
                )}
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 text-slate-300">
              <Flame className="w-4 h-4 text-amber-400" />
              4s: <span className="font-bold text-white">{sb?.fours ?? 0}</span>{" "}
              • 6s: <span className="font-bold text-white">{sb?.sixes ?? 0}</span>
            </div>
          </div>

          {match.result_text && (
            <div className="mt-3 inline-flex items-center px-3 py-1 rounded-lg bg-pitch-500/20 border border-pitch-500/40 text-pitch-300 text-sm font-semibold">
              {match.result_text}
            </div>
          )}
        </div>

        {/* Latest Delivery Spotlight */}
        <div className="rounded-xl border border-slate-700/70 bg-navy-950/70 p-4 min-w-[260px] lg:max-w-[340px]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Latest Delivery
            </span>
            {badge && (
              <span
                className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md border ${badge.cls}`}
              >
                {badge.label}
              </span>
            )}
          </div>
          {latestBall ? (
            <>
              <p className="text-xs text-slate-300 font-medium tabular-nums mb-1">
                Over {latestBall.over}.{latestBall.ball} • {latestBall.bowler} to{" "}
                <span className="text-white">{latestBall.striker}</span>
              </p>
              <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                {latestBall.commentary || "Generating verified AI commentary..."}
              </p>
            </>
          ) : (
            <p className="text-xs text-slate-400">
              Waiting for the next live delivery...
            </p>
          )}
        </div>
      </div>

      {/* This Over strip */}
      {recentOver && (
        <div className="mt-5 pt-4 border-t border-slate-700/60 flex flex-wrap items-center gap-3 relative">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 tabular-nums">
            Over {recentOver.over_number} ({recentOver.runs} runs)
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {recentOver.deliveries.map((chip, idx) => {
              let chipClass =
                "bg-navy-950 border-slate-700 text-slate-200";
              if (chip.startsWith("W") && chip !== "Wd" && !chip.endsWith("Wd")) {
                chipClass = "bg-red-500/20 border-red-500/60 text-red-300 font-bold";
              } else if (chip === "6" || chip.startsWith("6+")) {
                chipClass = "bg-purple-500/20 border-purple-500/60 text-purple-200 font-bold";
              } else if (chip === "4" || chip.startsWith("4+")) {
                chipClass = "bg-amber-500/20 border-amber-500/60 text-amber-200 font-bold";
              } else if (chip.includes("Wd") || chip.includes("Nb")) {
                chipClass = "bg-sky-500/15 border-sky-500/40 text-sky-200";
              }
              return (
                <span
                  key={`${recentOver.over_number}-${idx}-${chip}`}
                  className={`min-w-[32px] h-8 px-2 inline-flex items-center justify-center rounded-full border text-xs tabular-nums ${chipClass}`}
                >
                  {chip}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
