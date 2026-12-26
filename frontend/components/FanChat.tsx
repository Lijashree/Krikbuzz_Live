"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  MessageSquare,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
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

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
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
    <div className="rounded-2xl border border-jade/60 bg-forest flex flex-col h-[520px] overflow-hidden shadow-card">
      <div className="px-4 py-3.5 bg-pine-deep border-b border-sage/20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-lime-fresh" />
          <div>
            <h3 className="font-display text-sm font-bold text-ink-primary leading-tight">
              Fan Chat
            </h3>
            <p className="text-[10px] text-ink-secondary">
              Match room: <span className="font-mono">{matchId}</span>
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest border border-jade/60 text-moss">
          <ShieldCheck className="w-3 h-3 text-lime-fresh" />
          AI Moderated
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-pine/55">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-sm text-ink-secondary text-center px-6 gap-2">
            <MessageSquare className="w-7 h-7 text-sage/60" />
            <p>Quiet in the stands so far — cheer on your team!</p>
          </div>
        ) : (
          messages.map((m) => {
            const isSelf = user?.id === m.user_id;
            return (
              <div
                key={m.id}
                className={`flex items-start gap-2.5 ${
                  isSelf ? "flex-row-reverse" : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-7 h-7 rounded-full font-display font-bold text-[10px] inline-flex items-center justify-center shrink-0 mt-0.5 ${
                    isSelf
                      ? "bg-lime-fresh text-ink-dark"
                      : "bg-mint-pale text-ink-dark"
                  }`}
                >
                  {initials(m.username)}
                </span>
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-sm max-w-[82%] shadow-sm ${
                    isSelf
                      ? "bg-lime-fresh text-ink-dark rounded-tr-sm"
                      : "bg-mint-pale text-ink-dark rounded-tl-sm"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3 mb-0.5">
                    <span className="font-display text-xs font-bold text-pine">
                      {m.username}
                    </span>
                    <span className="font-mono text-[10px] text-ink-dark-muted tabular-nums">
                      {formatTime(m.created_at)}
                    </span>
                  </div>
                  <p className="break-words leading-snug text-ink-dark">
                    {m.text}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <div
          className={`mx-3 my-2 px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            error.kind === "moderation"
              ? "bg-cricket-ball-soft border-cricket-ball/50 text-cricket-ball"
              : "bg-cricket-boundary border-cricket-boundary text-cricket-boundary-dark"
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

      <div className="p-3 border-t border-sage/20 bg-pine-deep">
        {user ? (
          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="React to the latest ball..."
              className="flex-1 rounded-xl bg-forest border border-jade/60 focus:border-lime-fresh focus:outline-none px-3.5 py-2.5 text-sm text-ink-primary placeholder-ink-secondary/80"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-lime-fresh hover:bg-lime-deep disabled:opacity-50 text-ink-dark font-display font-bold text-sm transition-colors"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-3 text-xs text-ink-secondary">
            <span>Sign in to join the match conversation.</span>
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-lg bg-lime-fresh hover:bg-lime-deep text-ink-dark font-display font-bold"
            >
              Log in
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
