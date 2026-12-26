"use client";

import React from "react";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import type { ConnectionState } from "@/types";

interface ConnectionBadgeProps {
  status: ConnectionState;
  lastSeq: number;
  reconnectAttempt?: number;
}

export function ConnectionBadge({
  status,
  lastSeq,
  reconnectAttempt = 0,
}: ConnectionBadgeProps) {
  const config = {
    live: {
      label: "Live",
      classes: "bg-lime-fresh text-ink-dark border-lime-deep",
      icon: <Wifi className="w-3.5 h-3.5" />,
      dot: "bg-pine animate-pulse-live",
    },
    connecting: {
      label: "Connecting",
      classes: "bg-moss text-ink-dark border-sage",
      icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
      dot: "bg-forest",
    },
    reconnecting: {
      label: `Reconnecting${reconnectAttempt > 0 ? ` #${reconnectAttempt}` : ""}`,
      classes: "bg-cricket-boundary text-cricket-boundary-dark border-cricket-boundary",
      icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
      dot: "bg-cricket-boundary-dark",
    },
    offline: {
      label: "Disconnected",
      classes: "bg-cricket-ball-soft text-cricket-ball border-cricket-ball/40",
      icon: <WifiOff className="w-3.5 h-3.5" />,
      dot: "bg-cricket-ball",
    },
  }[status];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold ${config.classes}`}
    >
      <span className={`w-2 h-2 rounded-full ${config.dot}`} />
      {config.icon}
      <span>{config.label}</span>
      <span className="font-mono text-[11px] opacity-80 tabular-nums border-l border-current/25 pl-2">
        seq #{lastSeq}
      </span>
    </div>
  );
}
