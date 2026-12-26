"use client";

import React, { useState } from "react";
import { Database, Loader2, Send, Sparkles } from "lucide-react";
import { askMatch } from "@/services/matches";

interface QAItem {
  id: number;
  question: string;
  answer: string;
  verified: boolean;
  source: string;
}

const SUGGESTED_QUESTIONS = [
  "Who is the top scorer?",
  "What is the current score?",
  "How many wickets have fallen?",
  "What is the current run rate?",
  "Who hit the most boundaries?",
];

export function AskMatchPanel({ matchId }: { matchId: string }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<QAItem[]>([]);

  const submitQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    setQuestion("");

    try {
      const res = await askMatch(matchId, trimmed);
      setHistory((prev) => [
        ...prev,
        {
          id: Date.now(),
          question: trimmed,
          answer: res.answer,
          verified: res.verified,
          source: res.source,
        },
      ]);
    } catch {
      setError("Unable to reach Ask the Match right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-sage/80 bg-mint-pale text-ink-dark flex flex-col h-[520px] overflow-hidden shadow-card pitch-lines-light">
      <div className="px-5 py-3.5 bg-pine text-ink-primary flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-lime-fresh text-ink-dark inline-flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-bold leading-tight">
              Ask the Match
            </h3>
            <p className="text-[10px] text-ink-secondary">
              Verified Cricket Analyst
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-forest text-lime-fresh border border-jade/60">
          <Database className="w-3 h-3" />
          DB-Grounded
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {history.length === 0 ? (
          <div className="space-y-5 py-4">
            <div className="space-y-1.5">
              <p className="font-display text-lg font-bold text-ink-dark">
                What do you want to know about this match?
              </p>
              <p className="text-sm text-ink-dark-muted leading-relaxed">
                Every statistic is queried from live PostgreSQL ball records
                before Gemini formats your answer.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitQuestion(q)}
                  className="text-xs font-semibold px-3.5 py-2 rounded-xl border border-pine/20 bg-moss/65 hover:bg-pine hover:text-lime-fresh text-ink-dark transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {history.map((item) => (
              <div key={item.id} className="space-y-2">
                <div className="flex justify-end">
                  <div className="rounded-2xl rounded-tr-sm bg-pine text-ink-primary px-4 py-2.5 text-sm font-medium max-w-[85%]">
                    {item.question}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-tl-sm bg-mint-bright border border-sage/80 px-4 py-3 text-sm text-ink-dark max-w-[92%] space-y-1.5 shadow-sm">
                    <p className="leading-relaxed">{item.answer}</p>
                    <p className="font-mono text-[10px] uppercase tracking-wider font-semibold text-forest">
                      {item.verified
                        ? `Verified • ${item.source}`
                        : "Outside verified match data"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5 pt-2">
              {SUGGESTED_QUESTIONS.slice(0, 4).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void submitQuestion(q)}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-lg border border-pine/20 bg-moss/50 hover:bg-pine hover:text-lime-fresh text-ink-dark transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        )}

        {loading && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-moss text-ink-dark text-xs font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Checking verified match records...
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-cricket-ball/40 bg-cricket-ball-soft px-3.5 py-2.5 text-xs font-medium text-cricket-ball">
            {error}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="p-3 border-t border-pine/15 bg-moss/50 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder="Ask about scorers, wickets, run rate..."
          className="flex-1 rounded-xl bg-mint-bright border border-sage focus:border-pine focus:outline-none px-3.5 py-2.5 text-sm text-ink-dark placeholder-ink-dark-muted/70"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Send question"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-pine hover:bg-forest disabled:opacity-50 text-lime-fresh font-bold text-sm transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
