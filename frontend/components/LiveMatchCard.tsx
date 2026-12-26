"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Radio } from "lucide-react";
import { TeamCrest } from "./TeamCrest";
import type { MatchListItem } from "@/types";

interface LiveMatchCardProps {
  match: MatchListItem;
  tone?: "forest" | "mint";
}

export function LiveMatchCard({
  match,
  tone = "forest",
}: LiveMatchCardProps) {
  const isLive = match.status === "live";
  const isMint = tone === "mint";

  return (
    <article
      className={`relative overflow-hidden rounded-2xl p-6 sm:p-7 transition-all duration-200 hover:-translate-y-0.5 shadow-card hover:shadow-lift border ${
        isMint
          ? "bg-mint-pale border-sage/70 text-ink-dark pitch-lines-light"
          : "bg-forest border-jade/60 text-ink-primary pitch-lines"
      }`}
    >
      {/* Subtle decorative stadium pitch photography */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
        <Image
          src={isMint ? "/images/batting-action.webp" : "/images/live-pitch.webp"}
          alt=""
          fill
          loading="lazy"
          sizes="(max-width: 1280px) 100vw, 1200px"
          className={`object-cover object-center ${
            isMint ? "opacity-15" : "opacity-25"
          }`}
        />
        <div
          className={`absolute inset-0 ${
            isMint
              ? "bg-gradient-to-r from-mint-pale via-mint-pale/92 to-mint-pale/80"
              : "bg-gradient-to-r from-forest via-forest/90 to-pine-deep/80"
          }`}
        />
      </div>

      {/* Meta row */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.12em] ${
              isLive
                ? isMint
                  ? "bg-pine text-lime-fresh"
                  : "bg-lime-fresh text-ink-dark"
                : isMint
                ? "bg-moss text-ink-dark"
                : "bg-pine text-ink-secondary"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isLive
                  ? isMint
                    ? "bg-lime-fresh animate-pulse-live"
                    : "bg-pine animate-pulse-live"
                  : "bg-current opacity-60"
              }`}
            />
            {match.status}
          </span>
          <span
            className={`text-xs font-medium ${
              isMint ? "text-ink-dark-muted" : "text-ink-secondary"
            }`}
          >
            T20 • Innings {match.current_innings} of 2 • Match {match.id}
          </span>
        </div>

        <span
          className={`font-mono text-xs font-semibold tabular-nums ${
            isMint ? "text-ink-dark-muted" : "text-sage"
          }`}
        >
          Cycle #{match.cycle_number}
        </span>
      </div>

      {/* Teams & Oversized Score */}
      <div className="relative grid md:grid-cols-[1fr_auto_1fr] items-center gap-6 mb-6">
        <div className="flex items-start gap-3.5">
          <TeamCrest
            name={match.team_a}
            size="lg"
            variant={isMint ? "light" : "dark"}
          />
          <div className="min-w-0">
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-0.5 ${
                match.batting_team === match.team_a
                  ? isMint
                    ? "text-forest"
                    : "text-lime-fresh"
                  : isMint
                  ? "text-ink-dark-muted"
                  : "text-ink-secondary"
              }`}
            >
              {match.batting_team === match.team_a ? "Batting Now" : "Fielding"}
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-tight">
              {match.team_a}
            </h3>
            {match.batting_team === match.team_a && (
              <div className="mt-1.5 flex items-baseline gap-2.5 tabular-nums">
                <span className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-none">
                  {match.current_score}/{match.current_wickets}
                </span>
                <span
                  className={`font-mono text-sm font-medium ${
                    isMint ? "text-ink-dark-muted" : "text-ink-secondary"
                  }`}
                >
                  {match.current_overs} ov
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="hidden md:flex flex-col items-center">
          <span
            className={`w-px h-6 ${isMint ? "bg-pine/20" : "bg-sage/30"}`}
          />
          <span
            className={`my-1 font-display text-xs font-bold uppercase tracking-[0.18em] ${
              isMint ? "text-ink-dark-muted" : "text-ink-secondary"
            }`}
          >
            vs
          </span>
          <span
            className={`w-px h-6 ${isMint ? "bg-pine/20" : "bg-sage/30"}`}
          />
        </div>

        <div className="flex items-start md:flex-row-reverse gap-3.5 md:text-right">
          <TeamCrest
            name={match.team_b}
            size="lg"
            variant={isMint ? "light" : "dark"}
          />
          <div className="min-w-0">
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.12em] mb-0.5 ${
                match.batting_team === match.team_b
                  ? isMint
                    ? "text-forest"
                    : "text-lime-fresh"
                  : isMint
                  ? "text-ink-dark-muted"
                  : "text-ink-secondary"
              }`}
            >
              {match.batting_team === match.team_b ? "Batting Now" : "Fielding"}
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-tight">
              {match.team_b}
            </h3>
            {match.batting_team === match.team_b && (
              <div className="mt-1.5 flex md:justify-end items-baseline gap-2.5 tabular-nums">
                <span className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-none">
                  {match.current_score}/{match.current_wickets}
                </span>
                <span
                  className={`font-mono text-sm font-medium ${
                    isMint ? "text-ink-dark-muted" : "text-ink-secondary"
                  }`}
                >
                  {match.current_overs} ov
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer stats & CTA */}
      <div
        className={`relative pt-4 border-t flex flex-wrap items-center justify-between gap-4 ${
          isMint ? "border-pine/15" : "border-sage/20"
        }`}
      >
        <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums">
          <div>
            <span
              className={`text-[11px] uppercase tracking-wider block ${
                isMint ? "text-ink-dark-muted" : "text-ink-secondary"
              }`}
            >
              Run Rate
            </span>
            <span className="font-mono font-bold text-base">
              {match.run_rate.toFixed(2)}
            </span>
          </div>
          {match.target !== null && (
            <div>
              <span
                className={`text-[11px] uppercase tracking-wider block ${
                  isMint ? "text-ink-dark-muted" : "text-ink-secondary"
                }`}
              >
                Target
              </span>
              <span className="font-mono font-bold text-base">
                {match.target}
              </span>
            </div>
          )}
          <div>
            <span
              className={`text-[11px] uppercase tracking-wider block ${
                isMint ? "text-ink-dark-muted" : "text-ink-secondary"
              }`}
            >
              Ball Seq
            </span>
            <span className="font-mono font-bold text-base">
              #{match.latest_seq}
            </span>
          </div>
        </div>

        <Link
          href={`/matches/${encodeURIComponent(match.id)}`}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors ${
            isMint
              ? "bg-pine hover:bg-forest text-ink-primary"
              : "bg-lime-fresh hover:bg-lime-deep text-ink-dark"
          }`}
        >
          <Radio className="w-4 h-4" />
          View Match
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>
    </article>
  );
}
