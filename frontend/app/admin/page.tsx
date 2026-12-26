"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  StepForward,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/services/api";
import { controlSimulation, fetchAdminStatus } from "@/services/matches";
import type { AdminStatus } from "@/types";

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [status, setStatus] = useState<AdminStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchAdminStatus();
      setStatus(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load admin status."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "admin") {
      setError("Admin privileges are required to view this page.");
      setLoading(false);
      return;
    }
    void loadStatus();
  }, [authLoading, user, router, loadStatus]);

  const runAction = async (
    matchId: string,
    action: "start" | "pause" | "step" | "reset"
  ) => {
    setActionBusy(`${matchId}-${action}`);
    setFeedback(null);
    setError(null);
    try {
      const res = await controlSimulation(matchId, action);
      setFeedback(res.message);
      await loadStatus();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Simulation action failed."
      );
    } finally {
      setActionBusy(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-4">
        <div className="h-32 rounded-3xl bg-forest/70 animate-pulse border border-jade/40" />
        <div className="h-64 rounded-2xl bg-forest/50 animate-pulse border border-jade/30" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sage/20 pb-5">
        <div className="flex items-center gap-3.5">
          <span className="w-12 h-12 rounded-2xl bg-lime-fresh text-ink-dark inline-flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </span>
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-lime-fresh">
              Broadcast Operations
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink-primary tracking-tight">
              Admin Control Console
            </h1>
          </div>
        </div>
        {user?.role === "admin" && (
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest hover:bg-forest-light border border-jade/60 text-xs font-display font-semibold text-ink-primary transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Telemetry
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-cricket-ball/40 bg-cricket-ball-soft p-4 text-sm font-medium text-cricket-ball">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-2xl border border-sage bg-moss p-4 text-sm font-medium text-ink-dark">
          {feedback}
        </div>
      )}

      {status && (
        <>
          {/* Layered telemetry stat cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-mint-pale text-ink-dark border border-sage/70 p-5 shadow-card">
              <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-forest mb-2">
                <Database className="w-4 h-4" />
                Database
              </div>
              <p className="font-display text-2xl font-bold uppercase">
                {status.database_dialect}
              </p>
              <p className="text-xs text-ink-dark-muted mt-1 capitalize">
                {status.environment} environment
              </p>
            </div>

            <div className="rounded-2xl bg-forest text-ink-primary border border-jade/60 p-5 shadow-card">
              <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-lime-fresh mb-2">
                <Server className="w-4 h-4" />
                Redis Pub/Sub
              </div>
              <p className="font-display text-2xl font-bold">
                {status.redis_connected ? "Connected" : "Fallback"}
              </p>
              <p className="text-xs text-ink-secondary mt-1">
                {status.redis_connected ? "Distributed mode" : "In-process bus"}
              </p>
            </div>

            <div className="rounded-2xl bg-moss text-ink-dark border border-sage/70 p-5 shadow-card">
              <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-forest mb-2">
                <Sparkles className="w-4 h-4" />
                Gemini AI
              </div>
              <p className="font-display text-2xl font-bold">
                {status.gemini_configured ? "Active" : "Fallback"}
              </p>
              <p className="text-xs text-ink-dark-muted mt-1">
                Commentary &amp; moderation
              </p>
            </div>

            <div className="rounded-2xl bg-jade text-ink-primary border border-sage/40 p-5 shadow-card">
              <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-mint-pale mb-2">
                <Radio className="w-4 h-4 text-lime-fresh" />
                WebSockets
              </div>
              <p className="font-mono text-3xl font-bold tabular-nums leading-none">
                {status.active_ws_connections}
              </p>
              <p className="text-xs text-mint-pale/85 mt-1">Active viewers</p>
            </div>
          </div>

          {/* Match Simulator Controls */}
          <div className="rounded-2xl border border-jade/60 bg-forest overflow-hidden shadow-card">
            <div className="px-5 py-4 bg-pine-deep border-b border-sage/20 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-ink-primary">
                Match Simulators
              </h2>
              <span className="font-mono text-[11px] text-ink-secondary">
                RBAC Protected • Single Writer Lock
              </span>
            </div>

            <div className="divide-y divide-sage/15">
              {status.matches.map((m) => (
                <div
                  key={m.id}
                  className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display text-lg font-bold text-ink-primary">
                        {m.name}
                      </span>
                      <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-pine border border-jade/50 text-mint-pale">
                        {m.id}
                      </span>
                      <span
                        className={`text-[11px] font-display font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                          m.simulator_running
                            ? "bg-lime-fresh text-ink-dark"
                            : "bg-cricket-boundary text-ink-dark"
                        }`}
                      >
                        {m.simulator_running ? "Running" : "Paused"}
                      </span>
                    </div>
                    <p className="text-xs text-ink-secondary font-mono tabular-nums">
                      Status: {m.status} • Innings {m.current_innings} • Cycle #
                      {m.cycle_number} • Seq #{m.latest_seq}
                      {m.worker_id ? ` • Worker: ${m.worker_id}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void runAction(m.id, "start")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-lime-fresh hover:bg-lime-deep text-ink-dark font-display text-xs font-bold disabled:opacity-50 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Start
                    </button>
                    <button
                      type="button"
                      onClick={() => void runAction(m.id, "pause")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-moss hover:bg-moss-soft text-ink-dark font-display text-xs font-bold disabled:opacity-50 transition-colors"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                    <button
                      type="button"
                      onClick={() => void runAction(m.id, "step")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-mint-pale hover:bg-mint-bright text-ink-dark font-display text-xs font-bold disabled:opacity-50 transition-colors"
                    >
                      <StepForward className="w-3.5 h-3.5" />
                      Emit Ball
                    </button>
                    <button
                      type="button"
                      onClick={() => void runAction(m.id, "reset")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cricket-ball hover:opacity-90 text-ink-primary font-display text-xs font-bold disabled:opacity-50 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      New Cycle
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
