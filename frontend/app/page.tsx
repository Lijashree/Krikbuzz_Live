"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  MessageSquare,
  Sparkles,
  Trophy,
  Zap,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { LiveMatchCard } from "@/components/LiveMatchCard";
import { fetchMatches } from "@/services/matches";
import { useAuth } from "@/context/AuthContext";
import type { MatchListItem } from "@/types";

const FEATURES = [
  {
    icon: Zap,
    title: "Real-Time WebSocket Feed",
    desc: "Sub-second ball-by-ball updates backed by Redis Pub/Sub with gap-free sequence replay on reconnect.",
  },
  {
    icon: Trophy,
    title: "Over Predictions & Leaderboard",
    desc: "Predict 0-5, 6-10, or 11+ runs before each over locks. Atomic scoring updates the live rankings.",
  },
  {
    icon: Sparkles,
    title: "Verified Gemini AI Insights",
    desc: "Async single-line ball commentary, innings summaries, and database-grounded Ask the Match Q&A.",
  },
  {
    icon: MessageSquare,
    title: "Moderated Fan Chat",
    desc: "Live match-room chat protected by Redis sliding-window rate limits and AI safety moderation.",
  },
];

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
      setError("Could not connect to the Krikbuzz Live API. Ensure the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMatches();
    const timer = setInterval(loadMatches, 6000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-14">
      {/* Hero */}
      <section className="text-center max-w-3xl mx-auto space-y-5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-pitch-500/10 border border-pitch-500/30 text-pitch-400 text-xs font-bold uppercase tracking-wider">
          <Activity className="w-3.5 h-3.5" />
          Live Cricket Telemetry • Powered by AI
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.08]">
          Every ball, every prediction,{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-pitch-400 to-emerald-300">
            in real time.
          </span>
        </h1>

        <p className="text-base sm:text-lg text-slate-400 leading-relaxed">
          Experience continuous live cricket with gap-free WebSocket replay,
          verified Gemini AI commentary, interactive over predictions, and
          real-time fan chat.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/matches/demo"
            className="px-6 py-3 rounded-xl bg-pitch-500 hover:bg-pitch-400 text-navy-950 font-bold text-sm transition-all shadow-lg shadow-pitch-500/25"
          >
            Watch Live Demo Match
          </Link>
          {!user && (
            <Link
              href="/signup"
              className="px-6 py-3 rounded-xl border border-slate-700 hover:border-pitch-500/50 bg-navy-850 text-white font-semibold text-sm transition-colors"
            >
              Create Free Fan Account
            </Link>
          )}
        </div>
      </section>

      {/* Live Matches */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse-dot" />
            Live Matches
          </h2>
          <button
            onClick={() => void loadMatches()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-pitch-400 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="h-52 rounded-2xl border border-slate-800 bg-navy-850/60 animate-pulse" />
        ) : error ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-300 text-center">
            {error}
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-navy-850/60 p-8 text-center text-slate-400 text-sm">
            No matches available right now.
          </div>
        ) : (
          <div className="grid gap-6">
            {matches.map((match) => (
              <LiveMatchCard key={match.id} match={match} />
            ))}
          </div>
        )}
      </section>

      {/* Feature Highlights */}
      <section className="space-y-6">
        <h2 className="text-xl font-bold text-white text-center">
          Built for Production Scale &amp; Reliability
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-800/90 bg-navy-850/70 p-5 hover:border-pitch-500/40 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-pitch-500/15 border border-pitch-500/30 flex items-center justify-center mb-3">
                <Icon className="w-5 h-5 text-pitch-400" />
              </div>
              <h3 className="text-sm font-bold text-white mb-1.5">{title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Security note */}
      <section className="rounded-2xl border border-slate-800 bg-navy-900/60 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-pitch-400 shrink-0" />
          <p className="text-xs sm:text-sm text-slate-300">
            Authoritative PostgreSQL storage • JWT &amp; bcrypt authentication •
            Zero hallucinated match stats • Redis Pub/Sub horizontal scaling.
          </p>
        </div>
        <Link
          href="/matches/demo"
          className="text-xs font-bold text-pitch-400 hover:text-pitch-300"
        >
          Open Match Centre →
        </Link>
      </section>
    </div>
  );
}
