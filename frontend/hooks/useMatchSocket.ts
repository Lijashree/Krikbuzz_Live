"use client";

import { useEffect, useRef, useState } from "react";
import { WS_URL } from "@/services/api";
import { fetchBallsSince } from "@/services/matches";
import type {
  BallEvent,
  ChatMessage,
  ConnectionState,
  InningsSummary,
  LeaderboardEntry,
} from "@/types";

interface UseMatchSocketOptions {
  matchId: string;
  initialSeq: number;
  enabled?: boolean;
  onBall: (ball: BallEvent) => void;
  onCommentary: (seq: number, commentary: string) => void;
  onChatMessage: (message: ChatMessage) => void;
  onLeaderboard: (leaderboard: LeaderboardEntry[]) => void;
  onInningsSummary: (summary: InningsSummary) => void;
}

export function useMatchSocket({
  matchId,
  initialSeq,
  enabled = true,
  onBall,
  onCommentary,
  onChatMessage,
  onLeaderboard,
  onInningsSummary,
}: UseMatchSocketOptions) {
  const [status, setStatus] = useState<ConnectionState>("connecting");
  const [lastSeq, setLastSeq] = useState<number>(initialSeq);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const lastSeqRef = useRef<number>(initialSeq);
  const callbacksRef = useRef({
    onBall,
    onCommentary,
    onChatMessage,
    onLeaderboard,
    onInningsSummary,
  });

  useEffect(() => {
    callbacksRef.current = {
      onBall,
      onCommentary,
      onChatMessage,
      onLeaderboard,
      onInningsSummary,
    };
  }, [onBall, onCommentary, onChatMessage, onLeaderboard, onInningsSummary]);

  useEffect(() => {
    if (initialSeq > lastSeqRef.current) {
      lastSeqRef.current = initialSeq;
      setLastSeq(initialSeq);
    }
  }, [initialSeq]);

  useEffect(() => {
    if (!enabled || !matchId) return;

    let cancelled = false;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let recoveringGap = false;

    const deliverOrderedBall = async (incoming: BallEvent) => {
      if (incoming.seq <= lastSeqRef.current) {
        return; // deduplicate
      }
      // Gap detected: recover missed balls via REST before advancing feed
      if (incoming.seq > lastSeqRef.current + 1 && !recoveringGap) {
        recoveringGap = true;
        try {
          const missed = await fetchBallsSince(matchId, lastSeqRef.current);
          if (!cancelled) {
            for (const m of missed) {
              if (m.seq > lastSeqRef.current) {
                lastSeqRef.current = m.seq;
                setLastSeq(m.seq);
                callbacksRef.current.onBall(m);
              }
            }
          }
        } catch {
          // Proceed with incoming ball if REST recovery momentarily fails
        } finally {
          recoveringGap = false;
        }
      }
      if (!cancelled && incoming.seq > lastSeqRef.current) {
        lastSeqRef.current = incoming.seq;
        setLastSeq(incoming.seq);
        callbacksRef.current.onBall(incoming);
      }
    };

    const connect = () => {
      if (cancelled) return;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");
      const since = lastSeqRef.current;
      const url = `${WS_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;

      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (cancelled) return;
        attempt = 0;
        setReconnectAttempt(0);
        setStatus("live");
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        let payload: Record<string, unknown>;
        try {
          payload = JSON.parse(event.data);
        } catch {
          return;
        }

        const type = payload.type;
        if (type === "ball") {
          void deliverOrderedBall(payload as unknown as BallEvent);
        } else if (type === "commentary") {
          const seq = Number(payload.seq);
          const text = String(payload.commentary || "");
          if (seq && text) {
            callbacksRef.current.onCommentary(seq, text);
          }
        } else if (type === "chat" && payload.message) {
          callbacksRef.current.onChatMessage(payload.message as ChatMessage);
        } else if (type === "leaderboard" && Array.isArray(payload.leaderboard)) {
          callbacksRef.current.onLeaderboard(payload.leaderboard as LeaderboardEntry[]);
        } else if (type === "innings_summary" && payload.summary) {
          callbacksRef.current.onInningsSummary(payload.summary as InningsSummary);
        } else if (type === "ping" && ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "pong" }));
        }
      };

      ws.onerror = () => {
        // onclose will handle reconnection with backoff
      };

      ws.onclose = () => {
        if (cancelled) return;
        scheduleReconnect();
      };
    };

    const scheduleReconnect = () => {
      if (cancelled) return;
      attempt += 1;
      setReconnectAttempt(attempt);
      setStatus("reconnecting");
      const delayMs = Math.min(15000, 1000 * Math.pow(1.6, attempt - 1));
      retryTimer = setTimeout(connect, delayMs);
    };

    connect();

    return () => {
      cancelled = true;
      setStatus("offline");
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, [matchId, enabled]);

  return { status, lastSeq, reconnectAttempt };
}
