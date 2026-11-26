"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell, Pie, PieChart } from "recharts";
import { formatMoney } from "@/lib/money";
import { label } from "@/lib/constants";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;

export function MonthlyChart({ data, currency }: { data: { month: string; received: number; invoiced: number }[]; currency: string }) {
  const hasData = data.some((d) => d.received > 0 || d.invoiced > 0);
  if (!hasData) {
    return <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">No {currency} payments or invoices in this period.</div>;
  }
  return (
    <div className="h-72 w-full" role="img" aria-label={`Monthly payments received vs invoiced in ${currency}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
          <XAxis dataKey="month" tickFormatter={monthLabel} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
          <YAxis
            tickFormatter={(v: number) => formatMoney(v, currency, { compact: true })}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
            width={72}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--popover-foreground)" }}
            labelFormatter={(m) => monthLabel(String(m))}
            formatter={(v, name) => [formatMoney(Number(v), currency), name === "received" ? "Payments received" : "Invoiced"]}
          />
          <Legend formatter={(v) => (v === "received" ? "Payments received" : "Invoiced")} wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="invoiced" fill="var(--chart-muted)" radius={[4, 4, 0, 0]} maxBarSize={36} />
          <Bar dataKey="received" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const PIE_COLORS = ["var(--primary)", "var(--success)", "var(--warning)", "#0ea5e9", "#fb7185", "#94a3b8", "#c4b5fd"];

export function MethodChart({ data, currency }: { data: Record<string, number>; currency: string }) {
  const rows = Object.entries(data)
    .map(([k, v]) => ({ name: label(k), value: v }))
    .sort((a, b) => b.value - a.value);
  if (rows.length === 0) return <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">No payments in this period.</div>;
  return (
    <div className="h-56 w-full" role="img" aria-label="Payments by method">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={rows} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} stroke="var(--card)">
            {rows.map((r, i) => (
              <Cell key={r.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--popover-foreground)" }}
            formatter={(v) => formatMoney(Number(v), currency)}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
