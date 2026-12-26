"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import {
  ListOrdered,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { ScoreHeader } from "@/components/ScoreHeader";
import { BallFeed } from "@/components/BallFeed";
import { Scorecard } from "@/components/Scorecard";
import { PredictionPanel } from "@/components/PredictionPanel";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { FanChat } from "@/components/FanChat";
import { AskMatchPanel } from "@/components/AskMatchPanel";
import { InningsSummaryCard } from "@/components/InningsSummaryCard";
import { RunRateChart } from "@/components/RunRateChart";
import { useAuth } from "@/context/AuthContext";
import { useMatchSocket } from "@/hooks/useMatchSocket";
import {
  fetchChatMessages,
  fetchLeaderboard,
  fetchMatchDetail,
  fetchPredictionWindow,
} from "@/services/matches";
import type {
  BallEvent,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  MatchDetail,
  PredictionWindow,
} from "@/types";

type TabId =
  | "commentary"
  | "scorecard"
  | "predictions"
  | "leaderboard"
  | "chat"
  | "ask";

const VALID_TABS: TabId[] = [
  "commentary",
  "scorecard",
  "predictions",
  "leaderboard",
  "chat",
  "ask",
];

const TABS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "commentary", label: "Commentary", icon: Radio },
  { id: "scorecard", label: "Scorecard", icon: ListOrdered },
  { id: "predictions", label: "Predictions", icon: Target },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "chat", label: "Fan Chat", icon: MessageSquare },
  { id: "ask", label: "Ask the Match", icon: Sparkles },
];

function MatchCentreContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const matchId = typeof params?.id === "string" ? params.id : "demo";
  const { user } = useAuth();

  const tabParam = searchParams.get("tab") as TabId | null;
  const [activeTab, setActiveTab] = useState<TabId>(
    tabParam && VALID_TABS.includes(tabParam) ? tabParam : "commentary"
  );
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [predictionWindow, setPredictionWindow] =
    useState<PredictionWindow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [initialSeq, setInitialSeq] = useState(0);

  useEffect(() => {
    if (tabParam && VALID_TABS.includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const refreshMatchDetail = useCallback(async () => {
    try {
      const detail = await fetchMatchDetail(matchId);
      setMatch(detail);
      setBalls((prev) => {
        const bySeq = new Map<number, BallEvent>();
        for (const b of prev) bySeq.set(b.seq, b);
        for (const b of detail.recent_balls) {
          const existing = bySeq.get(b.seq);
          bySeq.set(
            b.seq,
            existing && existing.commentary && !b.commentary
              ? { ...b, commentary: existing.commentary }
              : b
          );
        }
        return Array.from(bySeq.values())
          .sort((a, b) => a.seq - b.seq)
          .slice(-80);
      });
      return detail;
    } catch {
      return null;
    }
  }, [matchId]);

  const refreshPredictions = useCallback(async () => {
    try {
      const win = await fetchPredictionWindow(matchId);
      setPredictionWindow(win);
    } catch {
      // ignore transient error
    }
  }, [matchId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      fetchMatchDetail(matchId),
      fetchChatMessages(matchId),
      fetchLeaderboard(matchId),
      fetchPredictionWindow(matchId),
    ])
      .then(([detail, chat, lb, predWin]) => {
        if (!active) return;
        setMatch(detail);
        setBalls(detail.recent_balls);
        setInitialSeq(detail.latest_seq);
        setChatMessages(chat);
        setLeaderboard(lb);
        setPredictionWindow(predWin);
      })
      .catch(() => {
        if (!active) return;
        setError(
          `Unable to load match "${matchId}". Make sure the backend API is running.`
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [matchId, user?.id]);

  const handleBall = useCallback(
    (ball: BallEvent) => {
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) return prev;
        return [...prev, ball].sort((a, b) => a.seq - b.seq).slice(-80);
      });
      void refreshMatchDetail();
      void refreshPredictions();
    },
    [refreshMatchDetail, refreshPredictions]
  );

  const handleCommentary = useCallback((seq: number, commentary: string) => {
    setBalls((prev) =>
      prev.map((b) => (b.seq === seq ? { ...b, commentary } : b))
    );
  }, []);

  const handleChatMessage = useCallback((message: ChatMessage) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === message.id)) return prev;
      return [...prev, message].slice(-120);
    });
  }, []);

  const handleLeaderboard = useCallback(
    (entries: LeaderboardEntry[]) => {
      setLeaderboard(entries);
      void refreshPredictions();
    },
    [refreshPredictions]
  );

  const handleInningsSummary = useCallback((summary: InningsSummary) => {
    setMatch((prev) => {
      if (!prev) return prev;
      const filtered = prev.innings_summaries.filter(
        (s) =>
          !(
            s.innings === summary.innings &&
            s.cycle_number === summary.cycle_number
          )
      );
      return {
        ...prev,
        innings_summaries: [...filtered, summary].sort(
          (a, b) => a.innings - b.innings
        ),
      };
    });
  }, []);

  const {
    status: wsStatus,
    lastSeq,
    reconnectAttempt,
  } = useMatchSocket({
    matchId,
    initialSeq,
    enabled: !loading && !error,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChatMessage: handleChatMessage,
    onLeaderboard: handleLeaderboard,
    onInningsSummary: handleInningsSummary,
  });

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="h-64 rounded-3xl bg-forest/70 animate-pulse border border-jade/40" />
        <div className="h-96 rounded-2xl bg-forest/50 animate-pulse border border-jade/30" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-2xl border border-cricket-ball/40 bg-cricket-ball-soft p-8 text-center text-cricket-ball font-medium">
          {error || "Match not found."}
        </div>
      </div>
    );
  }

  const latestBall = balls.length > 0 ? balls[balls.length - 1] : null;
  const currentOverSummaries = match.current_scoreboard?.over_summaries || [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <ScoreHeader
        match={match}
        wsStatus={wsStatus}
        lastSeq={lastSeq}
        reconnectAttempt={reconnectAttempt}
        latestBall={latestBall}
        recentBalls={balls}
      />

      {match.innings_summaries.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {match.innings_summaries.map((summary) => (
            <InningsSummaryCard
              key={`${summary.cycle_number}-${summary.innings}`}
              summary={summary}
            />
          ))}
        </div>
      )}

      {/* Editorial Tab Bar */}
      <div className="flex overflow-x-auto gap-1.5 p-1.5 rounded-2xl bg-pine-deep border border-sage/20">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-display text-sm font-semibold transition-colors ${
                active
                  ? "bg-lime-fresh text-ink-dark"
                  : "text-ink-secondary hover:text-ink-primary hover:bg-forest/70"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Main Content + Sticky Broadcast Companion Rail */}
      <div className="grid lg:grid-cols-[1fr_370px] gap-6 items-start">
        <div className="space-y-5 min-w-0">
          {activeTab === "commentary" && (
            <>
              <RunRateChart overSummaries={currentOverSummaries} />
              <BallFeed balls={balls} />
            </>
          )}

          {activeTab === "scorecard" && (
            <Scorecard scoreboards={match.innings_scoreboards} />
          )}

          {activeTab === "predictions" && (
            <PredictionPanel
              matchId={matchId}
              windowData={predictionWindow}
              onSubmitted={() => void refreshPredictions()}
            />
          )}

          {activeTab === "leaderboard" && (
            <LeaderboardTable entries={leaderboard} />
          )}

          {activeTab === "chat" && (
            <FanChat matchId={matchId} messages={chatMessages} />
          )}

          {activeTab === "ask" && <AskMatchPanel matchId={matchId} />}
        </div>

        <aside className="hidden lg:block space-y-5 sticky top-20">
          {activeTab !== "chat" ? (
            <FanChat matchId={matchId} messages={chatMessages} />
          ) : (
            <AskMatchPanel matchId={matchId} />
          )}
          {activeTab !== "leaderboard" && leaderboard.length > 0 && (
            <LeaderboardTable entries={leaderboard.slice(0, 5)} compact />
          )}
        </aside>
      </div>
    </div>
  );
}

export default function MatchCentrePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="h-64 rounded-3xl bg-forest/70 animate-pulse border border-jade/40" />
        </div>
      }
    >
      <MatchCentreContent />
    </Suspense>
  );
}
