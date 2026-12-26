"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  Target,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/services/api";
import { submitPrediction } from "@/services/matches";
import type { PredictionBucket, PredictionWindow } from "@/types";

interface PredictionPanelProps {
  matchId: string;
  windowData: PredictionWindow | null;
  onSubmitted: () => void;
}

const BUCKETS: {
  value: PredictionBucket;
  label: string;
  hint: string;
}[] = [
  { value: "0-5", label: "0–5 Runs", hint: "Tight spell or breakthrough over" },
  { value: "6-10", label: "6–10 Runs", hint: "Steady rotation & a boundary" },
  { value: "11+", label: "11+ Runs", hint: "High-momentum attacking over" },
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
      <div className="rounded-2xl border border-jade/40 bg-forest/70 p-6 animate-pulse h-52" />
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
        text: `Locked in "${selectedBucket}" for Innings ${windowData.current_innings}, Over ${windowData.next_open_over}.`,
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
      {/* Interactive Prediction Card — Forest Surface */}
      <div className="rounded-2xl border border-jade/60 bg-forest text-ink-primary p-5 sm:p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-lime-fresh text-ink-dark inline-flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display text-xl font-bold leading-tight">
                Over {windowData.next_open_over} Prediction
              </h3>
              <p className="text-xs text-ink-secondary">
                Innings {windowData.current_innings} • Includes all runs and extras
              </p>
            </div>
          </div>

          {windowData.is_open ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-lime-fresh text-ink-dark">
              <Clock className="w-3.5 h-3.5" />
              Open until ball 1
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-cricket-ball-soft text-cricket-ball">
              <Lock className="w-3.5 h-3.5" />
              {windowData.locked_reason || "Locked"}
            </span>
          )}
        </div>

        {/* Scoring key pills */}
        <div className="flex flex-wrap gap-2 mb-5 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-pine text-lime-fresh font-semibold">
            Exact bucket: +10 pts
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-pine text-moss font-semibold">
            Adjacent bucket: +3 pts
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-pine text-ink-secondary">
            Miss: 0 pts
          </span>
        </div>

        {!user ? (
          <div className="rounded-2xl bg-mint-pale text-ink-dark p-5 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm font-medium">
              Sign in to lock your call for Over {windowData.next_open_over} and
              climb the leaderboard.
            </p>
            <Link
              href="/login"
              className="px-5 py-2.5 rounded-xl bg-pine hover:bg-forest text-ink-primary font-display font-bold text-sm transition-colors"
            >
              Log in to Predict
            </Link>
          </div>
        ) : alreadyPredictedCurrent ? (
          <div className="rounded-2xl bg-moss text-ink-dark p-4 flex items-start gap-3 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-pine shrink-0 mt-0.5" />
            <span>
              Your call for Innings {windowData.current_innings}, Over{" "}
              {windowData.next_open_over} is locked in. Points are scored
              automatically as soon as the over finishes.
            </span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    disabled={!windowData.is_open || submitting}
                    onClick={() => setSelectedBucket(b.value)}
                    className={`rounded-2xl border p-4 text-left transition-all disabled:opacity-50 ${
                      active
                        ? "bg-lime-fresh border-lime-deep text-ink-dark shadow-card"
                        : "bg-pine border-jade/50 text-ink-primary hover:bg-pine-soft"
                    }`}
                  >
                    <p className="font-display text-xl font-bold tracking-tight">
                      {b.label}
                    </p>
                    <p
                      className={`text-xs mt-1 ${
                        active ? "text-ink-dark-muted" : "text-ink-secondary"
                      }`}
                    >
                      {b.hint}
                    </p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!windowData.is_open || submitting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-mint-pale hover:bg-mint-bright disabled:opacity-50 text-ink-dark font-display font-bold text-sm transition-colors"
            >
              {submitting
                ? "Locking in..."
                : `Submit "${selectedBucket}" Call`}
            </button>
          </>
        )}

        {feedback && (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-sm font-medium flex items-center gap-2 ${
              feedback.type === "success"
                ? "bg-moss border-sage text-ink-dark"
                : "bg-cricket-ball-soft border-cricket-ball/40 text-cricket-ball"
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

      {/* Prediction History — Pale Mint Table */}
      {user && (
        <div className="rounded-2xl border border-sage/70 bg-mint-pale text-ink-dark overflow-hidden shadow-card">
          <div className="px-5 py-3.5 bg-pine text-ink-primary">
            <h4 className="font-display text-sm font-bold">
              Your Prediction History
            </h4>
          </div>
          {windowData.predictions.length === 0 ? (
            <p className="p-8 text-center text-sm text-ink-dark-muted">
              No predictions submitted for this match yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] font-display uppercase tracking-[0.12em] text-ink-dark-muted border-b border-pine/15 bg-moss/55">
                  <tr>
                    <th className="py-3 px-5">Inn / Over</th>
                    <th className="py-3 px-3">Call</th>
                    <th className="py-3 px-3 text-right">Actual Runs</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-5 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pine/10 tabular-nums">
                  {windowData.predictions.map((p) => (
                    <tr key={p.id} className="hover:bg-moss/25">
                      <td className="py-3 px-5 font-display font-semibold">
                        Inn {p.innings} • Over {p.over}
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2.5 py-0.5 rounded-full bg-pine text-lime-fresh font-mono text-xs font-bold">
                          {p.bucket}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-ink-dark-muted">
                        {p.actual_runs !== null ? p.actual_runs : "—"}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`text-xs font-semibold capitalize ${
                            p.status === "scored"
                              ? "text-forest"
                              : "text-cricket-boundary-dark"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right font-mono font-bold text-ink-dark">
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
