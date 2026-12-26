"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { LiveMatchCard } from "@/components/LiveMatchCard";
import { TeamCrest } from "@/components/TeamCrest";
import { fetchMatches } from "@/services/matches";
import { useAuth } from "@/context/AuthContext";
import type { MatchListItem } from "@/types";

export default function HomePage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState<MatchListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = async () => {
    setError(null);
    try {
      const list = await fetchMatches();
      setMatches(list);
    } catch {
      setError(
        "Could not reach the Krikbuzz Live API. Please check the backend connection and refresh."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMatches();
    const timer = setInterval(loadMatches, 6000);
    return () => clearInterval(timer);
  }, []);

  const liveMatches = matches.filter(
    (m) => m.status === "live" || m.status === "paused"
  );
  const upcomingMatches = matches.filter((m) => m.status === "scheduled");
  const featured = liveMatches[0] || matches[0] || null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-16 sm:space-y-20">
      {/* HERO — Asymmetric Editorial Broadcast */}
      <section className="grid lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-12 items-center">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-forest border border-jade/60 text-xs font-semibold uppercase tracking-[0.14em] text-lime-fresh">
            <span className="w-2 h-2 rounded-full bg-lime-fresh animate-pulse-live" />
            Krikbuzz — A Fresh Take on Live Cricket
          </div>

          <h1 className="font-display text-4xl sm:text-6xl xl:text-[68px] font-bold tracking-[-0.03em] leading-[0.98] text-ink-primary">
            CRICKET,
            <br />
            LIVE AND{" "}
            <span className="text-lime-fresh">UNFILTERED.</span>
          </h1>

          <p className="text-base sm:text-lg text-ink-secondary max-w-xl leading-relaxed">
            Every ball. Every moment. Every prediction. Experience cricket
            beyond the scoreboard.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={featured ? `/matches/${encodeURIComponent(featured.id)}` : "/#live-matches"}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-lime-fresh hover:bg-lime-deep text-ink-dark font-display font-bold text-sm transition-colors shadow-card"
            >
              Explore Live Matches
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href={user ? "/matches/demo?tab=chat" : "/signup"}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-jade hover:bg-jade-light text-ink-primary font-display font-semibold text-sm transition-colors"
            >
              Join the Community
            </Link>
          </div>
        </div>

        {/* Featured Live Match Preview — Pale Mint Editorial Card */}
        <div className="rounded-3xl bg-mint-pale text-ink-dark p-6 sm:p-7 shadow-editorial border border-sage/80 pitch-lines-light">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-pine/15 mb-5">
            <span className="text-[11px] font-display font-bold uppercase tracking-[0.14em] text-forest">
              Featured Broadcast
            </span>
            {featured && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pine text-lime-fresh text-[10px] font-bold uppercase tracking-[0.12em]">
                <span className="w-1.5 h-1.5 rounded-full bg-lime-fresh animate-pulse-live" />
                {featured.status}
              </span>
            )}
          </div>

          {loading ? (
            <div className="space-y-4 animate-pulse py-4">
              <div className="h-6 w-2/3 rounded bg-moss" />
              <div className="h-14 w-1/2 rounded bg-moss" />
              <div className="h-10 w-full rounded bg-moss" />
            </div>
          ) : featured ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <TeamCrest name={featured.team_a} size="md" variant="light" />
                  <span className="font-display font-bold text-base leading-tight">
                    {featured.team_a}
                  </span>
                </div>
                <span className="text-xs font-display font-bold uppercase tracking-[0.16em] text-ink-dark-muted">
                  vs
                </span>
                <div className="flex items-center gap-2.5 text-right">
                  <span className="font-display font-bold text-base leading-tight">
                    {featured.team_b}
                  </span>
                  <TeamCrest name={featured.team_b} size="md" variant="light" />
                </div>
              </div>

              <div className="rounded-2xl bg-pine text-ink-primary p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-lime-fresh mb-1">
                  {featured.batting_team} • Innings {featured.current_innings}
                </p>
                <div className="flex flex-wrap items-baseline justify-between gap-3 tabular-nums">
                  <p className="font-display text-5xl sm:text-6xl font-bold tracking-tight leading-none">
                    {featured.current_score}
                    <span className="text-sage">/</span>
                    {featured.current_wickets}
                  </p>
                  <div className="text-right">
                    <p className="font-mono text-lg font-bold text-mint-pale">
                      {featured.current_overs} ov
                    </p>
                    <p className="font-mono text-xs text-ink-secondary">
                      CRR {featured.run_rate.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs font-medium text-ink-dark-muted">
                  {featured.target !== null
                    ? `Target: ${featured.target}`
                    : `Live ball sequence #${featured.latest_seq}`}
                </span>
                <Link
                  href={`/matches/${encodeURIComponent(featured.id)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-pine hover:text-forest transition-colors"
                >
                  Open Match Centre
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-dark-muted py-6">
              {error || "Connect to the live API to display the featured fixture."}
            </p>
          )}
        </div>
      </section>

      {/* LIVE MATCHES */}
      <section id="live-matches" className="space-y-5 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sage/20 pb-4">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-lime-fresh mb-1">
              On Air Now
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink-primary">
              Live Matches
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadMatches()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-forest hover:bg-forest-light border border-jade/50 text-xs font-semibold text-ink-primary transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="h-52 rounded-2xl bg-forest/60 border border-jade/30 animate-pulse" />
        ) : error ? (
          <div className="rounded-2xl bg-cricket-ball-soft border border-cricket-ball/40 p-6 text-sm text-cricket-ball font-medium">
            {error}
          </div>
        ) : liveMatches.length === 0 ? (
          <div className="rounded-2xl bg-forest border border-jade/40 p-8 text-center text-ink-secondary text-sm">
            No matches are currently live.
          </div>
        ) : (
          <div className="grid gap-6">
            {liveMatches.map((match, idx) => (
              <LiveMatchCard
                key={match.id}
                match={match}
                tone={idx % 2 === 0 ? "forest" : "mint"}
              />
            ))}
          </div>
        )}
      </section>

      {/* UPCOMING MATCHES */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-moss mb-1">
              Schedule
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink-primary">
              Upcoming Fixtures
            </h2>
          </div>
        </div>

        {upcomingMatches.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {upcomingMatches.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl bg-moss text-ink-dark p-5 border border-sage/70 shadow-card flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink-dark-muted">
                  <span>Scheduled</span>
                  <span>{m.total_overs} overs</span>
                </div>
                <div className="space-y-2">
                  <p className="font-display text-lg font-bold leading-snug">
                    {m.team_a} vs {m.team_b}
                  </p>
                </div>
                <Link
                  href={`/matches/${encodeURIComponent(m.id)}`}
                  className="inline-flex items-center gap-1 text-xs font-display font-bold text-pine hover:underline"
                >
                  Match Page <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-sage text-ink-dark p-6 border border-moss/60 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-pine text-lime-fresh flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">
                  No scheduled fixtures queued right now
                </h3>
                <p className="text-sm text-ink-dark-muted">
                  The live Chennai Strikers vs Mumbai Warriors demo match runs
                  continuously with new deliveries every 3 seconds.
                </p>
              </div>
            </div>
            <Link
              href="/matches/demo"
              className="px-4 py-2.5 rounded-xl bg-pine hover:bg-forest text-ink-primary font-display font-semibold text-xs transition-colors"
            >
              Jump Into Live Match
            </Link>
          </div>
        )}
      </section>

      {/* CRICKET INSIGHTS — Layered Green Bento Grid */}
      <section className="space-y-6">
        <div className="max-w-2xl">
          <p className="text-xs font-display font-semibold uppercase tracking-[0.14em] text-lime-fresh mb-1">
            Beyond the Scoreboard
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink-primary">
            Cricket Insights, Engineered for Speed
          </h2>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-mint-pale text-ink-dark p-6 flex flex-col justify-between gap-6 border border-sage/60 shadow-card">
            <div className="w-11 h-11 rounded-xl bg-pine text-lime-fresh flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold mb-1.5">
                Match Statistics
              </h3>
              <p className="text-sm text-ink-dark-muted leading-relaxed">
                True decimal overs, verified run rates, fall of wickets, and
                full batting &amp; bowling tables computed from every ball.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-forest text-ink-primary p-6 flex flex-col justify-between gap-6 border border-jade/60 shadow-card">
            <div className="w-11 h-11 rounded-xl bg-lime-fresh text-ink-dark flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold mb-1.5">
                Over Predictions
              </h3>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Call 0–5, 6–10, or 11+ runs before each over begins. Auto-locked
                on ball one and scored instantly when the over ends.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-moss text-ink-dark p-6 flex flex-col justify-between gap-6 border border-sage/70 shadow-card">
            <div className="w-11 h-11 rounded-xl bg-forest text-ink-primary flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold mb-1.5">
                Match Momentum
              </h3>
              <p className="text-sm text-ink-dark-muted leading-relaxed">
                Track scoring surges, run-rate swings, and wicket breakthroughs
                over by over as the innings unfolds live.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-jade text-ink-primary p-6 flex flex-col justify-between gap-6 border border-sage/40 shadow-card">
            <div className="w-11 h-11 rounded-xl bg-mint-pale text-ink-dark flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold mb-1.5">
                AI-Powered Insights
              </h3>
              <p className="text-sm text-mint-pale/90 leading-relaxed">
                Concise Gemini ball commentary, innings highlights, and
                database-grounded answers that never fabricate numbers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* COMMUNITY SECTION — Fan Chat + Ask the Match */}
      <section className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-3xl bg-forest border border-jade/60 p-7 sm:p-9 shadow-editorial flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-display font-semibold uppercase tracking-[0.14em] text-lime-fresh">
              <MessageSquare className="w-4 h-4" />
              Fan Community
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink-primary">
              Watch together in a live, moderated fan room.
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed max-w-md">
              Share reactions ball by ball with rate-limit protection and AI
              safety moderation built directly into every match room.
            </p>
          </div>
          <div>
            <Link
              href="/matches/demo?tab=chat"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-lime-fresh hover:bg-lime-deep text-ink-dark font-display font-bold text-sm transition-colors"
            >
              Open Fan Chat
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="rounded-3xl bg-mint-pale text-ink-dark border border-sage/80 p-7 sm:p-9 shadow-editorial flex flex-col justify-between gap-6 pitch-lines-light">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs font-display font-semibold uppercase tracking-[0.14em] text-forest">
              <Sparkles className="w-4 h-4" />
              Ask the Match
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Your cricket analyst, grounded in verified stats.
            </h2>
            <p className="text-sm text-ink-dark-muted leading-relaxed max-w-md">
              Ask about top scorers, run rates, boundaries, or wicket counts —
              every answer is checked against the live PostgreSQL record.
            </p>
          </div>
          <div>
            <Link
              href="/matches/demo?tab=ask"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-pine hover:bg-forest text-ink-primary font-display font-bold text-sm transition-colors"
            >
              Ask a Question
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
