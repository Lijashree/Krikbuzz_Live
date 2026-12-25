"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { OverSummary } from "@/types";

export function RunRateChart({
  overSummaries,
}: {
  overSummaries: OverSummary[];
}) {
  if (overSummaries.length === 0) return null;

  const data = overSummaries.map((ov) => ({
    over: `Ov ${ov.over_number}`,
    runs: ov.runs,
    wickets: ov.wickets,
  }));

  return (
    <div className="rounded-xl border border-slate-800 bg-navy-850/70 p-4">
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
        Runs Per Over
      </h4>
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="over"
              stroke="#64748b"
              tick={{ fill: "#94a3b8", fontSize: 11 }}
            />
            <YAxis
              stroke="#64748b"
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#09101d",
                border: "1px solid #334155",
                borderRadius: "8px",
                color: "#f8fafc",
                fontSize: "12px",
              }}
            />
            <Bar dataKey="runs" fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
