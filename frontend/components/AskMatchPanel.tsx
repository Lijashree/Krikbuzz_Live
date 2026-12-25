"use client";

import React, { useState } from "react";
import { Sparkles, Send, Database, Loader2 } from "lucide-react";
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
      setError("Unable to query Ask the Match right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-navy-850/80 flex flex-col h-[520px] overflow-hidden">
      <div className="px-4 py-3 bg-navy-800/80 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-pitch-400" />
          <h3 className="text-sm font-bold text-white">Ask the Match AI</h3>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-pitch-400">
          <Database className="w-3 h-3" />
          DB-Grounded
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {history.length === 0 ? (
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-400 text-center">
              Ask any question about the live match. Answers are calculated from
              verified database records—never guessed.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => submitQuestion(q)}
                  className="text-xs font-medium px-3 py-2 rounded-xl border border-slate-700/80 bg-navy-900 hover:border-pitch-500/50 hover:text-pitch-300 text-slate-200 transition-colors"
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
                  <div className="rounded-xl rounded-tr-sm bg-pitch-500/15 border border-pitch-500/35 px-3.5 py-2 text-sm text-pitch-100 max-w-[85%]">
                    {item.question}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="rounded-xl rounded-tl-sm bg-navy-900 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-200 max-w-[90%] space-y-1.5">
                    <p className="leading-relaxed">{item.answer}</p>
                    <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                      {item.verified
                        ? `Verified • ${item.source}`
                        : "Out of verified match scope"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            <div className="flex flex-wrap gap-1.5 pt-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => submitQuestion(q)}
                  className="text-[11px] px-2.5 py-1 rounded-lg border border-slate-800 bg-navy-900/70 hover:border-pitch-500/40 text-slate-400 hover:text-pitch-300 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-pitch-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            Checking verified match statistics...
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="p-3 border-t border-slate-800 bg-navy-900/70 flex gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder="Ask about scores, wickets, run rate..."
          className="flex-1 rounded-xl bg-navy-950 border border-slate-700 focus:border-pitch-500 focus:outline-none px-3.5 py-2 text-sm text-white placeholder-slate-500"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-pitch-500 hover:bg-pitch-400 disabled:opacity-50 text-navy-950 font-bold text-sm"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
