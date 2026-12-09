"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "@/components/theme/theme-provider";

function useChartPalette() {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return {
    dark,
    axis: { fontSize: 10, fill: dark ? "#94a3b8" : "#667085" } as const,
    gridStroke: dark ? "#1f2a40" : "#eef0f3",
    cursorFill: dark ? "rgba(255,255,255,0.04)" : "#f6f7f9",
    tooltipStyle: {
      borderRadius: 8,
      border: `1px solid ${dark ? "#232f45" : "#e4e7ec"}`,
      backgroundColor: dark ? "#111827" : "#ffffff",
      color: dark ? "#eef2f6" : "#171a21",
      boxShadow: dark ? "0 12px 28px rgba(0,0,0,0.45)" : "0 8px 24px rgba(16,24,40,0.08)",
      fontSize: 11,
      padding: "6px 10px",
    } as const,
    primaryStroke: dark ? "#6382ff" : "#3450d3",
    primaryFill: dark ? "rgba(99, 130, 255, 0.18)" : "#e8ecfc",
    secondaryStroke: dark ? "#34d399" : "#0f7b4f",
    secondaryFill: dark ? "rgba(52, 211, 153, 0.16)" : "#e6f4ee",
  };
}

export function BarSeriesChart({
  data,
  height = 210,
  color,
  horizontal = false,
  valueSuffix = "",
}: {
  data: { label: string; value: number; color?: string }[];
  height?: number;
  color?: string;
  horizontal?: boolean;
  valueSuffix?: string;
}) {
  const palette = useChartPalette();
  const barColor = color ?? palette.primaryStroke;

  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Bar chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={horizontal ? "vertical" : "horizontal"}
          margin={{ top: 8, right: 8, left: horizontal ? 8 : -18, bottom: 0 }}
          barCategoryGap="28%"
        >
          <CartesianGrid stroke={palette.gridStroke} vertical={false} />
          {horizontal ? (
            <>
              <XAxis type="number" tick={palette.axis} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="label" tick={palette.axis} axisLine={false} tickLine={false} width={110} />
            </>
          ) : (
            <>
              <XAxis dataKey="label" tick={palette.axis} axisLine={false} tickLine={false} interval={0} />
              <YAxis tick={palette.axis} axisLine={false} tickLine={false} allowDecimals={false} />
            </>
          )}
          <Tooltip
            cursor={{ fill: palette.cursorFill }}
            contentStyle={palette.tooltipStyle}
            formatter={(value) => [`${value}${valueSuffix}`, ""]}
          />
          <Bar dataKey="value" radius={2} maxBarSize={32}>
            {data.map((entry, index) => (
              <Cell key={index} fill={entry.color ?? barColor} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({
  data,
  height = 220,
  primaryLabel,
  secondaryLabel,
}: {
  data: { label: string; primary: number; secondary: number }[];
  height?: number;
  primaryLabel: string;
  secondaryLabel: string;
}) {
  const palette = useChartPalette();

  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke={palette.gridStroke} vertical={false} />
          <XAxis dataKey="label" tick={palette.axis} axisLine={false} tickLine={false} />
          <YAxis tick={palette.axis} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip contentStyle={palette.tooltipStyle} />
          <Area
            type="monotone"
            dataKey="primary"
            name={primaryLabel}
            stroke={palette.primaryStroke}
            fill={palette.primaryFill}
            strokeWidth={1.6}
            dot={false}
            activeDot={{ r: 3 }}
          />
          <Area
            type="monotone"
            dataKey="secondary"
            name={secondaryLabel}
            stroke={palette.secondaryStroke}
            fill={palette.secondaryFill}
            strokeWidth={1.6}
            dot={false}
            activeDot={{ r: 3 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
