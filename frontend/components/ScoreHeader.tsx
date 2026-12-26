"use client";

import React from "react";
import Image from "next/image";
import { Flame, Target, TrendingUp } from "lucide-react";
import { ConnectionBadge } from "./ConnectionBadge";
import { TeamCrest } from "./TeamCrest";
import type { BallEvent, ConnectionState, MatchDetail } from "@/types";

interface ScoreHeaderProps {
  match: MatchDetail;
  wsStatus: ConnectionState;
  lastSeq: number;
  reconnectAttempt: number;
  latestBall: BallEvent | null;
  recentBalls?: BallEvent[];
}

function ballBadgeStyle(ball: BallEvent): { label: string; cls: string } {
  if (ball.wicket) {
    return {
      label: "WICKET",
      cls: "bg-cricket-ball text-ink-primary",
    };
  }
  if (ball.batter_runs === 6) {
    return {
      label: "SIX • 6",
      cls: "bg-lime-fresh text-ink-dark border border-pine/20",
    };
  }
  if (ball.batter_runs === 4) {
    return {
      label: "FOUR • 4",
      cls: "bg-cricket-boundary text-ink-dark",
    };
  }
  if (ball.extra_type === "wide") {
    return {
      label: `WIDE +${ball.extra_runs}`,
      cls: "bg-cricket-extra text-cricket-extra-dark",
    };
  }
  if (ball.extra_type === "no_ball") {
    return {
      label: `NO BALL +${ball.total_runs}`,
      cls: "bg-cricket-extra text-cricket-extra-dark",
    };
  }
  if (ball.total_runs === 0) {
    return {
      label: "DOT",
      cls: "bg-pine text-ink-secondary",
    };
  }
  return {
    label: `${ball.total_runs} RUN${ball.total_runs === 1 ? "" : "S"}`,
    cls: "bg-moss text-ink-dark",
  };
}

function timelineCircleStyle(ball: BallEvent): { label: string; cls: string } {
  if (ball.wicket) {
    return { label: "W", cls: "bg-cricket-ball text-ink-primary ring-2 ring-cricket-ball/30" };
  }
  if (ball.extra_type === "wide") {
    return {
      label: ball.extra_runs > 1 ? `${ball.extra_runs}Wd` : "Wd",
      cls: "bg-cricket-extra text-cricket-extra-dark border border-cricket-extra-dark/20",
    };
  }
  if (ball.extra_type === "no_ball") {
    return {
      label: ball.batter_runs > 0 ? `${ball.batter_runs}Nb` : "Nb",
      cls: "bg-cricket-extra text-cricket-extra-dark border border-cricket-extra-dark/20",
    };
  }
  if (ball.extra_type === "bye") {
    return {
      label: `${ball.extra_runs}B`,
      cls: "bg-cricket-extra text-cricket-extra-dark border border-cricket-extra-dark/20",
    };
  }
  if (ball.extra_type === "leg_bye") {
    return {
      label: `${ball.extra_runs}Lb`,
      cls: "bg-cricket-extra text-cricket-extra-dark border border-cricket-extra-dark/20",
    };
  }
  if (ball.batter_runs === 6) {
    return { label: "6", cls: "bg-lime-fresh text-ink-dark font-bold ring-2 ring-lime-fresh/40" };
  }
  if (ball.batter_runs === 4) {
    return { label: "4", cls: "bg-cricket-boundary text-ink-dark font-bold" };
  }
  if (ball.total_runs === 0) {
    return { label: "•", cls: "bg-pine-deep text-ink-secondary border border-jade/50" };
  }
  return {
    label: String(ball.total_runs),
    cls: "bg-moss text-ink-dark font-semibold",
  };
}

export function ScoreHeader({
  match,
  wsStatus,
  lastSeq,
  reconnectAttempt,
  latestBall,
  recentBalls = [],
}: ScoreHeaderProps) {
  const sb = match.current_scoreboard;
  const bowlingTeam =
    sb?.bowling_team ||
    (sb?.batting_team === match.team_a ? match.team_b : match.team_a);
  const badge = latestBall ? ballBadgeStyle(latestBall) : null;
  const scoreKey = `${sb?.runs ?? 0}-${sb?.wickets ?? 0}-${sb?.legal_balls ?? 0}`;
  const timeline = [...recentBalls].sort((a, b) => a.seq - b.seq).slice(-14);

  return (
    <section className="rounded-3xl border border-jade/60 bg-forest shadow-editorial overflow-hidden pitch-lines">
      {/* Top broadcast bar */}
      <div className="px-5 sm:px-7 py-3.5 bg-pine-deep/80 border-b border-sage/20 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pine border border-jade/60 text-[11px] font-display font-bold uppercase tracking-[0.14em] text-lime-fresh">
            {match.status}
          </span>
          <span className="text-xs sm:text-sm font-medium text-ink-secondary">
            {match.team_a} vs {match.team_b}
            <span className="mx-2 opacity-40">•</span>
            Innings {match.current_innings} of 2
            <span className="mx-2 opacity-40 hidden sm:inline">•</span>
            <span className="hidden sm:inline font-mono text-xs">
              Cycle #{match.cycle_number}
            </span>
          </span>
        </div>

        <ConnectionBadge
          status={wsStatus}
          lastSeq={lastSeq}
          reconnectAttempt={reconnectAttempt}
        />
      </div>

      {/* Main scoreboard body */}
      <div className="relative overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          <Image
            src="/images/live-pitch.webp"
            alt=""
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            className="object-cover object-center opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-pine-deep/95 via-forest/88 to-pine-deep/85" />
        </div>
        <div className="relative p-5 sm:p-7 grid lg:grid-cols-[1fr_340px] gap-6 items-center">
        <div className="space-y-4">
          {/* Teams row */}
          <div className="flex flex-wrap items-center gap-3">
            <TeamCrest name={sb?.batting_team || match.team_a} size="md" />
            <div>
              <p className="text-[11px] font-display font-semibold uppercase tracking-[0.14em] text-lime-fresh">
                Batting Now
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-ink-primary leading-tight">
                {sb?.batting_team || match.team_a}
              </h1>
            </div>
            <span className="text-xs font-display font-bold uppercase tracking-[0.16em] text-ink-secondary px-2">
              vs
            </span>
            <div className="flex items-center gap-2.5 opacity-90">
              <TeamCrest name={bowlingTeam} size="sm" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
                  Bowling
                </p>
                <p className="font-display text-sm sm:text-base font-semibold text-ink-primary leading-tight">
                  {bowlingTeam}
                </p>
              </div>
            </div>
          </div>

          {/* Oversized score */}
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2 tabular-nums">
            <div
              key={scoreKey}
              className="animate-score-pop font-display text-6xl sm:text-7xl lg:text-[84px] font-bold tracking-[-0.04em] leading-[0.9] text-ink-primary"
            >
              {sb?.runs ?? 0}
              <span className="text-sage mx-0.5">/</span>
              {sb?.wickets ?? 0}
            </div>
            <div className="pb-1.5 space-y-0.5">
              <p className="font-mono text-xl sm:text-2xl font-bold text-lime-fresh leading-none">
                {sb?.overs ?? "0.0"}{" "}
                <span className="text-sm font-medium text-ink-secondary">
                  / {match.total_overs} ov
                </span>
              </p>
              <p className="text-xs font-medium text-ink-secondary">
                Extras: {sb?.extras_total ?? 0}
              </p>
            </div>
          </div>

          {/* Key rate metrics */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1 tabular-nums">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-pine/80 border border-jade/50 text-sm">
              <TrendingUp className="w-4 h-4 text-lime-fresh" />
              <span className="text-ink-secondary text-xs uppercase tracking-wider">
                CRR
              </span>
              <span className="font-mono font-bold text-ink-primary">
                {(sb?.run_rate ?? 0).toFixed(2)}
              </span>
            </div>

            {match.target !== null && (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-mint-pale text-ink-dark text-sm font-medium">
                <Target className="w-4 h-4 text-forest" />
                <span className="text-xs uppercase tracking-wider text-ink-dark-muted">
                  Target
                </span>
                <span className="font-mono font-bold">{match.target}</span>
                {match.required_runs !== null && match.required_runs > 0 && (
                  <span className="text-xs text-ink-dark-muted border-l border-pine/20 pl-2">
                    Need {match.required_runs} • RRR{" "}
                    <strong className="font-mono text-ink-dark">
                      {(match.required_run_rate ?? 0).toFixed(2)}
                    </strong>
                  </span>
                )}
              </div>
            )}

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-pine/80 border border-jade/50 text-sm">
              <Flame className="w-4 h-4 text-cricket-boundary" />
              <span className="font-mono font-bold text-ink-primary">
                {sb?.fours ?? 0}
              </span>
              <span className="text-ink-secondary text-xs">4s</span>
              <span className="text-jade">•</span>
              <span className="font-mono font-bold text-lime-fresh">
                {sb?.sixes ?? 0}
              </span>
              <span className="text-ink-secondary text-xs">6s</span>
            </div>
          </div>

          {match.result_text && (
            <div className="inline-flex items-center px-4 py-1.5 rounded-xl bg-lime-fresh text-ink-dark font-display font-bold text-sm">
              {match.result_text}
            </div>
          )}
        </div>

        {/* Latest Delivery Spotlight — Pale Mint Card */}
        <div className="rounded-2xl bg-mint-pale text-ink-dark border border-sage/80 p-5 shadow-card pitch-lines-light">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-display font-bold uppercase tracking-[0.14em] text-forest">
              Latest Delivery
            </span>
            {badge && (
              <span
                className={`text-[11px] font-display font-bold px-2.5 py-0.5 rounded-full ${badge.cls}`}
              >
                {badge.label}
              </span>
            )}
          </div>
          {latestBall ? (
            <div className="space-y-2">
              <p className="font-mono text-xs font-semibold text-ink-dark-muted tabular-nums">
                Over {latestBall.over}.{latestBall.ball}
                <span className="mx-1.5 opacity-40">•</span>
                {latestBall.bowler} to{" "}
                <span className="text-ink-dark font-bold">
                  {latestBall.striker}
                </span>
              </p>
              <p className="text-sm text-ink-dark leading-relaxed">
                {latestBall.commentary || "Preparing verified ball commentary..."}
              </p>
            </div>
          ) : (
            <p className="text-sm text-ink-dark-muted">
              Waiting for the next live delivery from the simulator...
            </p>
          )}
        </div>
        </div>
      </div>

      {/* Ball-by-Ball Timeline Strip */}
      {timeline.length > 0 && (
        <div className="px-5 sm:px-7 py-4 bg-pine/70 border-t border-sage/20 flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-[11px] font-display font-bold uppercase tracking-[0.14em] text-ink-secondary shrink-0">
            Recent Balls
          </span>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {timeline.map((ball) => {
              const chip = timelineCircleStyle(ball);
              return (
                <div
                  key={`tl-${ball.seq}`}
                  title={`Over ${ball.over}.${ball.ball} — ${ball.bowler} to ${ball.striker} (${ball.total_runs} runs)`}
                  className="flex flex-col items-center shrink-0 gap-1"
                >
                  <span
                    className={`w-9 h-9 rounded-full inline-flex items-center justify-center font-mono text-[11px] tabular-nums ${chip.cls}`}
                  >
                    {chip.label}
                  </span>
                  <span className="font-mono text-[9px] text-ink-secondary/80 tabular-nums">
                    {ball.over}.{ball.ball}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="hidden xl:flex items-center gap-3 ml-auto text-[10px] font-medium text-ink-secondary shrink-0">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-cricket-boundary" />4
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-lime-fresh" />6
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-cricket-ball" />W
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-cricket-extra" />Ex
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
