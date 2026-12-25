"use client";

import React from "react";
import { Wifi, WifiOff, RefreshCw } from "lucide-react";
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
      label: "Live WS",
      classes: "bg-pitch-500/15 border-pitch-500/35 text-pitch-400",
      icon: <Wifi className="w-3.5 h-3.5" />,
      dot: "bg-pitch-400 animate-pulse-dot",
    },
    connecting: {
      label: "Connecting",
      classes: "bg-amber-500/15 border-amber-500/35 text-amber-300",
      icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
      dot: "bg-amber-400",
    },
    reconnecting: {
      label: `Reconnecting${reconnectAttempt > 0 ? ` (${reconnectAttempt})` : ""}`,
      classes: "bg-amber-500/15 border-amber-500/35 text-amber-300",
      icon: <RefreshCw className="w-3.5 h-3.5 animate-spin" />,
      dot: "bg-amber-400",
    },
    offline: {
      label: "Offline",
      classes: "bg-red-500/15 border-red-500/35 text-red-400",
      icon: <WifiOff className="w-3.5 h-3.5" />,
      dot: "bg-red-500",
    },
  }[status];

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold ${config.classes}`}
    >
      <span className={`w-2 h-2 rounded-full ${config.dot}`} />
      {config.icon}
      <span>{config.label}</span>
      <span className="text-[11px] opacity-75 tabular-nums border-l border-current/25 pl-2">
        seq #{lastSeq}
      </span>
    </div>
  );
}
