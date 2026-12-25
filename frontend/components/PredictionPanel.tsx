"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Lock, CheckCircle2, AlertCircle, Target, Clock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/services/api";
import { submitPrediction } from "@/services/matches";
import type { PredictionBucket, PredictionWindow } from "@/types";

interface PredictionPanelProps {
  matchId: string;
  windowData: PredictionWindow | null;
  onSubmitted: () => void;
}

const BUCKETS: { value: PredictionBucket; label: string; hint: string }[] = [
  { value: "0-5", label: "0–5 Runs", hint: "Tight over or wickets" },
  { value: "6-10", label: "6–10 Runs", hint: "Balanced scoring" },
  { value: "11+", label: "11+ Runs", hint: "Big over / boundaries" },
];

export function PredictionPanel({
  matchId,
  windowData,
  onSubmitted,
}: PredictionPanelProps) {
  const { user } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket>("6-10");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  if (!windowData) {
    return (
      <div className="rounded-xl border border-slate-800 bg-navy-850/60 p-6 animate-pulse h-48" />
    );
  }

  const alreadyPredictedCurrent = windowData.predictions.some(
    (p) =>
      p.innings === windowData.current_innings &&
      p.over === windowData.next_open_over
  );

  const handleSubmit = async () => {
    setFeedback(null);
    setSubmitting(true);
    try {
      await submitPrediction(
        matchId,
        windowData.current_innings,
        windowData.next_open_over,
        selectedBucket
      );
      setFeedback({
        type: "success",
        text: `Locked in "${selectedBucket}" for Innings ${windowData.current_innings}, Over ${windowData.next_open_over}!`,
      });
      onSubmitted();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to submit prediction.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-800 bg-navy-850/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-pitch-400" />
            <h3 className="text-base font-bold text-white">
              Over {windowData.next_open_over} Prediction
            </h3>
            <span className="text-xs text-slate-400">
              (Innings {windowData.current_innings})
            </span>
          </div>

          {windowData.is_open ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-pitch-500/15 border border-pitch-500/40 text-pitch-400">
              <Clock className="w-3.5 h-3.5" />
              Open • Locks at first ball
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/40 text-red-300">
              <Lock className="w-3.5 h-3.5" />
              {windowData.locked_reason || "Locked"}
            </span>
          )}
        </div>

        <p className="text-xs text-slate-400 mb-4">
          Scoring: <strong className="text-pitch-400">10 pts</strong> exact
          bucket • <strong className="text-amber-300">3 pts</strong> adjacent
          bucket • 0 pts otherwise. Includes extras.
        </p>

        {!user ? (
          <div className="rounded-xl border border-slate-700/80 bg-navy-900/70 p-4 text-center">
            <p className="text-sm text-slate-300 mb-3">
              Log in to predict upcoming overs and climb the leaderboard.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-pitch-500 hover:bg-pitch-400 text-navy-950 font-bold text-sm"
            >
              Log in to Predict
            </Link>
          </div>
        ) : alreadyPredictedCurrent ? (
          <div className="rounded-xl border border-pitch-500/30 bg-pitch-500/10 p-4 flex items-center gap-2.5 text-sm text-pitch-300">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>
              You&apos;ve submitted your prediction for Innings{" "}
              {windowData.current_innings}, Over {windowData.next_open_over}.
              Points will auto-score once the over completes!
            </span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    disabled={!windowData.is_open || submitting}
                    onClick={() => setSelectedBucket(b.value)}
                    className={`rounded-xl border p-3.5 text-left transition-all disabled:opacity-50 ${
                      active
                        ? "border-pitch-400 bg-pitch-500/15 shadow-md shadow-pitch-500/15"
                        : "border-slate-700/80 bg-navy-900/60 hover:border-slate-600"
                    }`}
                  >
                    <p
                      className={`text-base font-extrabold ${
                        active ? "text-pitch-300" : "text-white"
                      }`}
                    >
                      {b.label}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">{b.hint}</p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!windowData.is_open || submitting}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-pitch-500 hover:bg-pitch-400 disabled:opacity-50 text-navy-950 font-bold text-sm transition-colors"
            >
              {submitting ? "Submitting..." : `Submit "${selectedBucket}" Prediction`}
            </button>
          </>
        )}

        {feedback && (
          <div
            className={`mt-4 rounded-lg border px-3.5 py-2.5 text-sm flex items-center gap-2 ${
              feedback.type === "success"
                ? "border-pitch-500/40 bg-pitch-500/10 text-pitch-300"
                : "border-red-500/40 bg-red-500/10 text-red-300"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Previous Predictions */}
      {user && (
        <div className="rounded-xl border border-slate-800 bg-navy-850/70 overflow-hidden">
          <div className="px-4 py-3 bg-navy-800/80 border-b border-slate-800">
            <h4 className="text-sm font-bold text-white">Your Predictions</h4>
          </div>
          {windowData.predictions.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              No predictions submitted for this match yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4">Inn / Over</th>
                    <th className="py-2.5 px-3">Pick</th>
                    <th className="py-2.5 px-3 text-right">Actual Runs</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 tabular-nums">
                  {windowData.predictions.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-medium text-slate-200">
                        Inn {p.innings} • Over {p.over}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-navy-900 border border-slate-700 text-xs font-bold text-slate-200">
                          {p.bucket}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-300">
                        {p.actual_runs !== null ? p.actual_runs : "—"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-xs font-semibold capitalize ${
                            p.status === "scored"
                              ? "text-pitch-400"
                              : "text-amber-300"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-white">
                        {p.points !== null ? `+${p.points}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
