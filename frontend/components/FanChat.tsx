"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageSquare, Send, ShieldAlert, AlertTriangle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/services/api";
import { postChatMessage } from "@/services/matches";
import type { ChatMessage } from "@/types";

interface FanChatProps {
  matchId: string;
  messages: ChatMessage[];
}

function formatTime(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function FanChat({ matchId, messages }: FanChatProps) {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{
    kind: "moderation" | "rate_limit" | "error";
    text: string;
  } | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    try {
      await postChatMessage(matchId, trimmed);
      setText("");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) {
          setError({ kind: "moderation", text: err.message });
        } else if (err.status === 429) {
          setError({
            kind: "rate_limit",
            text: err.retryAfter
              ? `${err.message} Retry in ${err.retryAfter}s.`
              : err.message,
          });
        } else {
          setError({ kind: "error", text: err.message });
        }
      } else {
        setError({ kind: "error", text: "Could not send message." });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-navy-850/80 flex flex-col h-[520px] overflow-hidden">
      <div className="px-4 py-3 bg-navy-800/80 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-pitch-400" />
          <h3 className="text-sm font-bold text-white">Live Fan Chat</h3>
        </div>
        <span className="text-[11px] text-slate-400">
          AI Moderated • 5 msgs / 10s
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-500 text-center">
            No messages yet. Cheer on your team!
          </div>
        ) : (
          messages.map((m) => {
            const isSelf = user?.id === m.user_id;
            return (
              <div
                key={m.id}
                className={`rounded-xl px-3.5 py-2.5 border text-sm ${
                  isSelf
                    ? "bg-pitch-500/10 border-pitch-500/30 ml-6"
                    : "bg-navy-900/80 border-slate-800 mr-6"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 mb-0.5">
                  <span
                    className={`text-xs font-bold ${
                      isSelf ? "text-pitch-300" : "text-slate-300"
                    }`}
                  >
                    {m.username}
                  </span>
                  <span className="text-[10px] text-slate-500 tabular-nums">
                    {formatTime(m.created_at)}
                  </span>
                </div>
                <p className="text-slate-200 break-words leading-snug">
                  {m.text}
                </p>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div
          className={`mx-3 mb-2 px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
            error.kind === "moderation"
              ? "bg-red-500/15 border-red-500/40 text-red-300"
              : "bg-amber-500/15 border-amber-500/40 text-amber-200"
          }`}
        >
          {error.kind === "moderation" ? (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{error.text}</span>
        </div>
      )}

      <div className="p-3 border-t border-slate-800 bg-navy-900/70">
        {user ? (
          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="Say something nice about the match..."
              className="flex-1 rounded-xl bg-navy-950 border border-slate-700 focus:border-pitch-500 focus:outline-none px-3.5 py-2 text-sm text-white placeholder-slate-500"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-pitch-500 hover:bg-pitch-400 disabled:opacity-50 text-navy-950 font-bold text-sm transition-colors"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
            <span>Sign in to join the live fan chat.</span>
            <Link
              href="/login"
              className="px-3 py-1.5 rounded-lg bg-pitch-500 hover:bg-pitch-400 text-navy-950 font-bold"
            >
              Log in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
