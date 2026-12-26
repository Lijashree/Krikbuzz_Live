"use client";

import React from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import type { OverSummary } from "@/types";

export function RunRateChart({
  overSummaries,
}: {
  overSummaries: OverSummary[];
}) {
  if (overSummaries.length === 0) return null;

  let cumulativeRuns = 0;
  let cumulativeBalls = 0;
  const data = overSummaries.map((ov) => {
    cumulativeRuns += ov.runs;
    cumulativeBalls += ov.legal_balls;
    const crr =
      cumulativeBalls > 0
        ? Number((cumulativeRuns / (cumulativeBalls / 6)).toFixed(2))
        : 0;
    return {
      over: `Ov ${ov.over_number}`,
      runs: ov.runs,
      wickets: ov.wickets,
      crr,
    };
  });

  return (
    <div className="rounded-2xl border border-sage/60 bg-mint-pale text-ink-dark p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-pine text-lime-fresh inline-flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </span>
          <div>
            <h4 className="font-display text-sm font-bold leading-tight">
              Match Momentum
            </h4>
            <p className="text-[11px] text-ink-dark-muted">
              Runs per over (bars) &amp; cumulative run rate (line)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-ink-dark-muted">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-jade" />
            Normal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-lime-deep" />
            11+
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-cricket-ball" />
            Wicket
          </span>
        </div>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(24, 57, 45, 0.14)"
              vertical={false}
            />
            <XAxis
              dataKey="over"
              stroke="#2E5242"
              tick={{ fill: "#2E5242", fontSize: 11 }}
              axisLine={{ stroke: "rgba(24, 57, 45, 0.25)" }}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              stroke="#2E5242"
              tick={{ fill: "#2E5242", fontSize: 11 }}
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="#18392D"
              tick={{ fill: "#18392D", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#18392D",
                border: "1px solid #477F62",
                borderRadius: "12px",
                color: "#F1F5EF",
                fontSize: "12px",
              }}
              itemStyle={{ color: "#E2EFE3" }}
              labelStyle={{ color: "#C5E68A", fontWeight: 700 }}
            />
            <Bar
              yAxisId="left"
              dataKey="runs"
              name="Runs"
              radius={[6, 6, 0, 0]}
              maxBarSize={36}
            >
              {data.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={
                    entry.wickets > 0
                      ? "#C93B3B"
                      : entry.runs >= 11
                      ? "#8DC148"
                      : "#477F62"
                  }
                />
              ))}
            </Bar>
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="crr"
              name="Run Rate"
              stroke="#10281F"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#10281F", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "#C5E68A", stroke: "#10281F", strokeWidth: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
