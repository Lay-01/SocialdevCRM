import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";

const PIE_COLORS = ["#ffffff", "#bdbdbd", "#777777", "#3a3f46"];

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg bg-elevated px-3 py-2 text-xs shadow-card ring-1 ring-slate-200/60">
      <p className="font-medium text-slate-700">{label ?? payload[0].name}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="tabular-nums text-slate-500">
          {entry.name}: <span className="font-medium">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Leads created per month (area). */
export function LeadsOverTimeChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -18 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#292d32" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#777e87" }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#777e87" }} tickLine={false} axisLine={false} allowDecimals={false} />
        <Tooltip content={<ChartTooltip />} />
        <Area
          type="monotone"
          dataKey="leads"
          name="Leads"
          stroke="#ffffff"
          strokeWidth={2}
          fill="#ffffff"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Won vs Lost split (pie). */
export function WonVsLostChart({ data }) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0);
  if (total === 0) {
    return (
      <p className="grid h-[220px] place-items-center text-sm text-slate-400">
        No decided deals yet.
      </p>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={55}
          outerRadius={80}
          paddingAngle={3}
        >
          {data.map((slice, index) => (
            <Cell key={slice.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip content={<ChartTooltip />} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Revenue received per month (bars). */
export function RevenueChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#292d32" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#777e87" }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 11, fill: "#777e87" }} tickLine={false} axisLine={false} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.06)" }} />
        <Bar dataKey="revenue" name="Revenue" fill="#e6e8ea" radius={[5, 5, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}
