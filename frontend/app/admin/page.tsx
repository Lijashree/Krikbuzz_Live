"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Play,
  Pause,
  StepForward,
  RotateCcw,
  RefreshCw,
  Database,
  Radio,
  Sparkles,
  Server,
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
      setError(err instanceof ApiError ? err.message : "Simulation action failed.");
    } finally {
      setActionBusy(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 space-y-4">
        <div className="h-32 rounded-2xl bg-navy-850/60 animate-pulse border border-slate-800" />
        <div className="h-64 rounded-2xl bg-navy-850/60 animate-pulse border border-slate-800" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">
              Admin Control Panel
            </h1>
            <p className="text-xs text-slate-400">
              RBAC-protected simulator orchestration and live telemetry
            </p>
          </div>
        </div>
        {user?.role === "admin" && (
          <button
            onClick={() => void loadStatus()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-700 bg-navy-850 hover:border-pitch-500/40 text-xs font-semibold text-slate-200"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-pitch-500/40 bg-pitch-500/10 p-4 text-sm text-pitch-300">
          {feedback}
        </div>
      )}

      {status && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-800 bg-navy-850/80 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                <Database className="w-4 h-4 text-pitch-400" />
                Database
              </div>
              <p className="text-lg font-extrabold text-white uppercase">
                {status.database_dialect}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-navy-850/80 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                <Server className="w-4 h-4 text-pitch-400" />
                Redis Pub/Sub
              </div>
              <p
                className={`text-lg font-extrabold ${
                  status.redis_connected ? "text-pitch-400" : "text-amber-300"
                }`}
              >
                {status.redis_connected ? "Connected" : "Fallback"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-navy-850/80 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                <Sparkles className="w-4 h-4 text-pitch-400" />
                Gemini AI
              </div>
              <p
                className={`text-lg font-extrabold ${
                  status.gemini_configured ? "text-pitch-400" : "text-amber-300"
                }`}
              >
                {status.gemini_configured ? "Configured" : "Fallback"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-navy-850/80 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                <Radio className="w-4 h-4 text-pitch-400" />
                Active WebSockets
              </div>
              <p className="text-lg font-extrabold text-white tabular-nums">
                {status.active_ws_connections}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-navy-850/80 overflow-hidden">
            <div className="px-5 py-3.5 bg-navy-800/80 border-b border-slate-800">
              <h2 className="text-sm font-bold text-white">
                Match Simulators
              </h2>
            </div>

            <div className="divide-y divide-slate-800/80">
              {status.matches.map((m) => (
                <div
                  key={m.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{m.name}</span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-navy-950 border border-slate-700 text-slate-300">
                        {m.id}
                      </span>
                      <span
                        className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          m.simulator_running
                            ? "bg-pitch-500/20 text-pitch-300"
                            : "bg-amber-500/20 text-amber-300"
                        }`}
                      >
                        {m.simulator_running ? "Worker Enabled" : "Paused"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 tabular-nums">
                      Status: {m.status} • Innings {m.current_innings} • Cycle #
                      {m.cycle_number} • Latest Seq #{m.latest_seq}
                      {m.worker_id ? ` • Worker: ${m.worker_id}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => void runAction(m.id, "start")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-pitch-500/20 border border-pitch-500/40 text-pitch-300 hover:bg-pitch-500/30 text-xs font-bold disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Start
                    </button>
                    <button
                      onClick={() => void runAction(m.id, "pause")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 text-xs font-bold disabled:opacity-50"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                    <button
                      onClick={() => void runAction(m.id, "step")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 hover:bg-sky-500/25 text-xs font-bold disabled:opacity-50"
                    >
                      <StepForward className="w-3.5 h-3.5" />
                      Emit Ball
                    </button>
                    <button
                      onClick={() => void runAction(m.id, "reset")}
                      disabled={actionBusy !== null}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25 text-xs font-bold disabled:opacity-50"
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
