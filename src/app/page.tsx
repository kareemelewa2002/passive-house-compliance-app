"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Thermometer,
  Wind,
  Sun,
  Droplets,
  Building2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";

// ── Static placeholder data ──────────────────────────────────────────────────

const PROFILE_DATA = [
  { cumulativeR: 0.0, temp: 20.0, dewPoint: 9.3 },
  { cumulativeR: 0.13, temp: 19.1, dewPoint: 9.3 },
  { cumulativeR: 0.16, temp: 18.9, dewPoint: 9.3 },
  { cumulativeR: 0.36, temp: 18.1, dewPoint: 9.3 },
  { cumulativeR: 7.86, temp: 9.5, dewPoint: 9.3 },
  { cumulativeR: 7.9, temp: -9.6, dewPoint: 9.3 },
  { cumulativeR: 7.94, temp: -10.0, dewPoint: 9.3 },
];

const CLIMATE_ZONES = [
  "Cairo-Almaza (Hot Arid)",
  "Central Europe - Würzburg (Temperate Continental)",
  "Nordic Subarctic - Oslo (Severe Winter)",
  "US Southwest - Phoenix (Extreme Desert Load)",
  "Maritime Temperate - London (Overcast/Mild)",
  "Equatorial Tropical - Singapore (Constant Core)",
];

const WINDOW_TYPOLOGIES = [
  "PH-Certified Triple Wood Insulated",
  "Ultra High-Perf Quadruple PVC (Krypton)",
  "Advanced Triple PVC (Argon Fill)",
  "Standard Double PVC (Low-E)",
  "Thermally Broken Aluminum Double",
];

// ── Sub-components ───────────────────────────────────────────────────────────

function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-700 bg-slate-800/60 p-4 ${className}`}
    >
      {title && (
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

function InputRow({
  label,
  unit,
  children,
}: {
  label: string;
  unit?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1.5">
      <label className="text-sm text-slate-300 min-w-0 flex-1">{label}</label>
      <div className="flex items-center gap-1.5 shrink-0">
        {children}
        {unit && <span className="text-xs text-slate-500 w-14">{unit}</span>}
      </div>
    </div>
  );
}

function inputClass() {
  return "w-28 rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm text-slate-200 focus:border-blue-500 focus:outline-none";
}

function selectClass() {
  return "w-48 rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-sm text-slate-200 focus:border-blue-500 focus:outline-none";
}

type KpiStatus = "pass" | "fail" | "warn" | "neutral";

function KpiCard({
  icon,
  label,
  value,
  unit,
  target,
  status,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  unit: string;
  target?: string;
  status: KpiStatus;
}) {
  const statusColors: Record<KpiStatus, string> = {
    pass: "text-emerald-400 border-emerald-800 bg-emerald-950/40",
    fail: "text-red-400 border-red-800 bg-red-950/40",
    warn: "text-amber-400 border-amber-800 bg-amber-950/40",
    neutral: "text-slate-300 border-slate-700 bg-slate-800/60",
  };
  const StatusIcon =
    status === "pass"
      ? CheckCircle2
      : status === "fail"
      ? XCircle
      : AlertTriangle;

  return (
    <div
      className={`rounded-xl border p-4 flex flex-col gap-1 ${statusColors[status]}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-70">
          {icon}
          {label}
        </div>
        <StatusIcon size={16} className="opacity-80" />
      </div>
      <div className="flex items-end gap-1 mt-1">
        <span className="text-3xl font-bold tabular-nums">{value}</span>
        <span className="text-sm opacity-60 mb-0.5">{unit}</span>
      </div>
      {target && (
        <div className="text-xs opacity-50 mt-0.5">Target: {target}</div>
      )}
    </div>
  );
}

function LayerRow({
  name,
  thickness,
  color,
}: {
  name: string;
  thickness: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2 py-1 text-sm">
      <div className={`w-3 h-6 rounded-sm shrink-0 ${color}`} />
      <span className="flex-1 text-slate-300">{name}</span>
      <span className="text-slate-500 tabular-nums">{thickness}</span>
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export default function Dashboard() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="border-b border-slate-700 bg-slate-900/80 backdrop-blur-sm px-6 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Building2 size={22} className="text-blue-400" />
          <div>
            <h1 className="text-sm font-bold text-slate-100 leading-none">
              Passive House Compliance Engine
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Building Energy Modeler — BSc 2026
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-900/60 border border-emerald-700 px-3 py-0.5 text-xs text-emerald-400 font-medium">
            Engine Ready
          </span>
        </div>
      </header>

      {/* 3-column grid */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[320px_1fr_280px] gap-4 p-4 max-w-[1600px] mx-auto w-full">
        {/* ── LEFT: Inputs ────────────────────────────────── */}
        <div className="flex flex-col gap-4">
          <Card title="Climate & Location">
            <InputRow label="Climate Zone">
              <select className={selectClass()} defaultValue={CLIMATE_ZONES[1]}>
                {CLIMATE_ZONES.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </InputRow>
            <InputRow label="Indoor Temperature" unit="°C">
              <input className={inputClass()} type="number" defaultValue={20} />
            </InputRow>
            <InputRow label="Orientation" unit="deg">
              <input
                className={inputClass()}
                type="number"
                defaultValue={180}
                min={0}
                max={359}
              />
            </InputRow>
          </Card>

          <Card title="Envelope Geometry">
            <InputRow label="Treated Floor Area" unit="m²">
              <input className={inputClass()} type="number" defaultValue={150} />
            </InputRow>
            <InputRow label="Interior Volume" unit="m³">
              <input className={inputClass()} type="number" defaultValue={375} />
            </InputRow>
            <InputRow label="Indoor RH" unit="%">
              <input
                className={inputClass()}
                type="number"
                defaultValue={50}
                min={1}
                max={100}
              />
            </InputRow>
          </Card>

          <Card title="Wall Assembly">
            <div className="mb-2 flex flex-col gap-0.5">
              <LayerRow
                name="Plaster Layer"
                thickness="15 mm"
                color="bg-yellow-200/40"
              />
              <LayerRow
                name="Brickwork"
                thickness="240 mm"
                color="bg-orange-300/40"
              />
              <LayerRow
                name="Insulation (Mineral Wool)"
                thickness="300 mm"
                color="bg-yellow-400/40"
              />
            </div>
            <button className="mt-2 w-full rounded-md border border-dashed border-slate-600 py-1.5 text-xs text-slate-500 hover:border-slate-400 hover:text-slate-300 transition-colors">
              + Add Layer
            </button>
          </Card>

          <Card title="Windows & Ventilation">
            <InputRow label="Window Typology">
              <select
                className={selectClass()}
                defaultValue={WINDOW_TYPOLOGIES[0]}
              >
                {WINDOW_TYPOLOGIES.map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
            </InputRow>
            <InputRow label="Window Area" unit="m²">
              <input className={inputClass()} type="number" defaultValue={12} />
            </InputRow>
            <InputRow label="Air Changes / Hour" unit="ACH">
              <input
                className={inputClass()}
                type="number"
                defaultValue={0.3}
                step={0.05}
              />
            </InputRow>
            <InputRow label="HRV Efficiency" unit="%">
              <input
                className={inputClass()}
                type="number"
                defaultValue={85}
                min={0}
                max={100}
              />
            </InputRow>
          </Card>

          <button className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold py-3 text-sm transition-colors">
            Run Simulation
          </button>
        </div>

        {/* ── MIDDLE: Visualization ───────────────────────── */}
        <div className="flex flex-col gap-4">
          <Card title="Temperature & Dew Point Profile" className="flex-1">
            <p className="text-xs text-slate-500 mb-3">
              X-axis: Cumulative Thermal Resistance (m²·K/W) — temperature
              varies linearly under steady-state conduction.
            </p>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart
                data={PROFILE_DATA}
                margin={{ top: 10, right: 20, left: 0, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
                <XAxis
                  dataKey="cumulativeR"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  label={{
                    value: "Cumulative R (m²·K/W)",
                    position: "insideBottom",
                    offset: -5,
                    fill: "#64748b",
                    fontSize: 11,
                  }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 11, fill: "#94a3b8" }}
                  label={{
                    value: "Temperature (°C)",
                    angle: -90,
                    position: "insideLeft",
                    fill: "#64748b",
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1a2332",
                    border: "1px solid #2d3748",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(v) => {
                    const n = typeof v === "number" ? v : Number(v);
                    return [`${Number.isFinite(n) ? n.toFixed(1) : "—"} °C`];
                  }}
                  labelFormatter={(l) => `R = ${Number(l).toFixed(2)} m²·K/W`}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                <ReferenceLine
                  y={17}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{
                    value: "17°C comfort",
                    fill: "#f59e0b",
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={9.3}
                  stroke="#06b6d4"
                  strokeDasharray="4 4"
                  label={{ value: "Dew point", fill: "#06b6d4", fontSize: 10 }}
                />
                <Line
                  type="monotone"
                  dataKey="temp"
                  name="Interface Temp"
                  stroke="#3b82f6"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#3b82f6" }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          <Card title="Annual Energy Balance — Monthly Breakdown">
            <p className="text-xs text-slate-500 mb-2">
              ISO 13790 monthly method — heating demand (kWh) per month.
              Placeholder data shown.
            </p>
            <div className="grid grid-cols-12 gap-1 items-end h-24">
              {[31, 18, 12, 6, 2, 0, 0, 0, 3, 8, 20, 28].map((v, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-sm bg-blue-500/60"
                    style={{ height: `${(v / 31) * 80}px` }}
                    title={`Month ${i + 1}: ${v} kWh`}
                  />
                  <span className="text-[9px] text-slate-600">
                    {["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][i]}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* ── RIGHT: KPIs & Results ───────────────────────── */}
        <div className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 px-1">
            Simulation Results
          </h2>

          <KpiCard
            icon={<Thermometer size={13} />}
            label="Annual Heating Demand"
            value="12.8"
            unit="kWh/m²a"
            target="≤ 15 kWh/m²a"
            status="pass"
          />
          <KpiCard
            icon={<Sun size={13} />}
            label="Annual Cooling Demand"
            value="18.4"
            unit="kWh/m²a"
            target="≤ 15 kWh/m²a"
            status="fail"
          />
          <KpiCard
            icon={<Droplets size={13} />}
            label="Winter Hygiene"
            value="PASS"
            unit=""
            target="No condensation risk"
            status="pass"
          />
          <KpiCard
            icon={<Wind size={13} />}
            label="Effective U-Value"
            value="0.124"
            unit="W/m²K"
            target="Ū < 0.15"
            status="pass"
          />

          <div className="mt-1 border-t border-slate-700 pt-3">
            <Card title="Compliance Summary">
              <div className="space-y-2 text-sm">
                {[
                  { label: "RT within 10–12 band", pass: true },
                  { label: "Inner surface > 17°C", pass: true },
                  { label: "No interstitial condensation", pass: true },
                  { label: "Thermal lag ≥ 10 h", pass: true },
                  { label: "Heating ≤ 15 kWh/m²a", pass: true },
                  { label: "Cooling ≤ 15 kWh/m²a", pass: false },
                ].map(({ label, pass }) => (
                  <div key={label} className="flex items-center gap-2">
                    {pass ? (
                      <CheckCircle2
                        size={14}
                        className="text-emerald-400 shrink-0"
                      />
                    ) : (
                      <XCircle size={14} className="text-red-400 shrink-0" />
                    )}
                    <span className={pass ? "text-slate-300" : "text-red-300"}>
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card title="Thermal Mass">
            <div className="text-2xl font-bold text-slate-100 tabular-nums">
              3,994,200
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              J/m²·K — Interior mass
            </div>
            <div className="mt-2 text-sm text-slate-300">
              Thermal Lag:{" "}
              <span className="font-semibold text-amber-400">10.3 h</span>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
