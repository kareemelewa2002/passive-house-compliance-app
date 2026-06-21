'use client';

import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceDot,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { Thermometer, Droplets, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

// ── Magnus–Tetens constants (Alduchov & Eskridge 1996 — thesis variant) ───────
const P0 = 610.94; // Pa  — MAGNUS_BASE_PA
const A  = 17.625; //      — MAGNUS_A
const B  = 243.04; // °C  — MAGNUS_B

const eSat     = (T: number): number => P0 * Math.exp((A * T) / (T + B));
const eActual  = (T: number, rh: number): number => (rh / 100) * eSat(T);
const dewPoint = (T: number, rh: number): number => {
  const gamma = Math.log(eActual(T, rh) / P0);
  return (B * gamma) / (A - gamma);
};

// ── Sub-components ─────────────────────────────────────────────────────────────

function SliderRow({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
  color = 'blue',
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  color?: 'blue' | 'teal' | 'violet';
}) {
  const trackColor = {
    blue:   'accent-blue-400',
    teal:   'accent-teal-400',
    violet: 'accent-violet-400',
  }[color];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <span className="font-mono text-sm font-semibold text-slate-100">
          {value.toFixed(step < 1 ? 1 : 0)}&thinsp;{unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`w-full cursor-pointer rounded-lg ${trackColor}`}
      />
      <div className="flex justify-between text-[10px] text-slate-600">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  unit,
  sub,
  accent = 'slate',
}: {
  label: string;
  value: string;
  unit: string;
  sub?: string;
  accent?: 'slate' | 'blue' | 'orange' | 'teal' | 'amber' | 'red';
}) {
  const ring: Record<string, string> = {
    slate:  'border-slate-700',
    blue:   'border-blue-500/50',
    orange: 'border-orange-500/50',
    teal:   'border-teal-500/50',
    amber:  'border-amber-500/50',
    red:    'border-red-500/60',
  };
  const valueColor: Record<string, string> = {
    slate:  'text-slate-100',
    blue:   'text-blue-300',
    orange: 'text-orange-300',
    teal:   'text-teal-300',
    amber:  'text-amber-300',
    red:    'text-red-400',
  };

  return (
    <div className={`rounded-lg border ${ring[accent]} bg-slate-800/60 p-3`}>
      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 font-mono text-lg font-bold leading-none ${valueColor[accent]}`}>
        {value}&thinsp;<span className="text-xs font-normal text-slate-400">{unit}</span>
      </p>
      {sub && <p className="mt-1 text-[10px] text-slate-600">{sub}</p>}
    </div>
  );
}

// ── Custom tooltip ─────────────────────────────────────────────────────────────

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-slate-200">T = {label}°C</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {p.value.toFixed(1)} Pa
        </p>
      ))}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function MagnusPlayground() {
  const [T, setT]   = useState(20);
  const [rh, setRh] = useState(50);

  const derived = useMemo(() => {
    const sat    = eSat(T);
    const actual = eActual(T, rh);
    const dp     = dewPoint(T, rh);
    const margin = T - dp;
    return { sat, actual, dp, margin };
  }, [T, rh]);

  const chartData = useMemo(() => {
    const pts: { T: number; eSat: number; eActual: number }[] = [];
    for (let t = -20; t <= 40; t += 0.5) {
      pts.push({
        T: parseFloat(t.toFixed(1)),
        eSat: parseFloat(eSat(t).toFixed(2)),
        eActual: parseFloat(eActual(t, rh).toFixed(2)),
      });
    }
    return pts;
  }, [rh]);

  const isCondensation  = derived.margin <= 0;
  const isWarning       = !isCondensation && derived.margin < 2;

  const dpFixed = parseFloat(derived.dp.toFixed(1));

  return (
    <div className="space-y-6 rounded-xl border border-slate-700/80 bg-slate-900/60 p-5 shadow-xl">

      {/* ── Sliders ── */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SliderRow
          label="Air Temperature (T)"
          unit="°C"
          value={T}
          min={-20}
          max={40}
          step={0.5}
          onChange={setT}
          color="blue"
        />
        <SliderRow
          label="Relative Humidity (RH)"
          unit="%"
          value={rh}
          min={0}
          max={100}
          step={1}
          onChange={setRh}
          color="teal"
        />
      </div>

      {/* ── Metrics grid ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard
          label="e_sat(T)"
          value={derived.sat.toFixed(1)}
          unit="Pa"
          sub="Saturation pressure"
          accent="blue"
        />
        <MetricCard
          label="e_actual"
          value={derived.actual.toFixed(1)}
          unit="Pa"
          sub={`RH/100 · e_sat`}
          accent="orange"
        />
        <MetricCard
          label="Dew Point T_dp"
          value={derived.dp.toFixed(1)}
          unit="°C"
          sub="Inverse Magnus"
          accent="teal"
        />
        <MetricCard
          label="Safety Margin"
          value={derived.margin.toFixed(1)}
          unit="K"
          sub="T − T_dp"
          accent={isCondensation ? 'red' : isWarning ? 'amber' : 'slate'}
        />
      </div>

      {/* ── Risk banner ── */}
      {isCondensation ? (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/60 bg-red-950/40 px-4 py-3">
          <XCircle size={18} className="shrink-0 text-red-400" />
          <div>
            <p className="text-sm font-bold text-red-300">CONDENSATION</p>
            <p className="text-xs text-red-400/80">
              T ({T.toFixed(1)}°C) ≤ T_dp ({derived.dp.toFixed(1)}°C) — surface moisture will form.
            </p>
          </div>
        </div>
      ) : isWarning ? (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/50 bg-amber-950/30 px-4 py-3">
          <AlertTriangle size={18} className="shrink-0 text-amber-400" />
          <div>
            <p className="text-sm font-bold text-amber-300">Condensation Risk</p>
            <p className="text-xs text-amber-400/80">
              Safety margin {derived.margin.toFixed(1)} K &lt; 2 K threshold — approaching dew point.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-emerald-600/40 bg-emerald-950/20 px-4 py-3">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-400" />
          <p className="text-xs text-emerald-300">
            No condensation risk — safety margin {derived.margin.toFixed(1)} K.
          </p>
        </div>
      )}

      {/* ── Chart ── */}
      <div className="rounded-lg border border-slate-700/60 bg-slate-800/40 p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Vapor Pressure vs Temperature
        </h3>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart
            data={chartData}
            margin={{ top: 8, right: 16, bottom: 8, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" strokeOpacity={0.6} />
            <XAxis
              dataKey="T"
              type="number"
              domain={[-20, 40]}
              tickCount={7}
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              label={{ value: 'Temperature (°C)', position: 'insideBottom', offset: -2, fill: '#64748b', fontSize: 11 }}
            />
            <YAxis
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              tickFormatter={(v: number) => `${(v / 1000).toFixed(1)}k`}
              label={{ value: 'Vapor Pressure (Pa)', angle: -90, position: 'insideLeft', offset: 12, fill: '#64748b', fontSize: 11 }}
            />
            <Tooltip content={<ChartTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: 11, color: '#94a3b8', paddingTop: 8 }}
              formatter={(value: string) => (
                <span style={{ color: value === 'eSat' ? '#60a5fa' : '#fb923c' }}>
                  {value === 'eSat' ? 'e_sat (saturation)' : `e_actual (RH = ${rh}%)`}
                </span>
              )}
            />

            {/* e_sat curve — solid blue */}
            <Line
              type="monotone"
              dataKey="eSat"
              name="eSat"
              stroke="#60a5fa"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, fill: '#60a5fa' }}
            />

            {/* e_actual = RH/100 · e_sat(T) — orange dashed */}
            <Line
              type="monotone"
              dataKey="eActual"
              name="eActual"
              stroke="#fb923c"
              strokeWidth={1.5}
              strokeDasharray="5 3"
              dot={false}
              activeDot={{ r: 3, fill: '#fb923c' }}
            />

            {/* Dew point vertical line */}
            {Number.isFinite(dpFixed) && dpFixed >= -20 && dpFixed <= 40 && (
              <ReferenceLine
                x={dpFixed}
                stroke="#2dd4bf"
                strokeDasharray="4 3"
                strokeWidth={1.5}
                label={{ value: `T_dp = ${dpFixed}°C`, position: 'top', fill: '#2dd4bf', fontSize: 10 }}
              />
            )}

            {/* Current state dot — orange, on e_actual curve */}
            <ReferenceDot
              x={T}
              y={parseFloat(derived.actual.toFixed(2))}
              r={5}
              fill="#fb923c"
              stroke="#1e293b"
              strokeWidth={2}
              label={{ value: 'Current', position: 'right', fill: '#fb923c', fontSize: 10 }}
            />

            {/* Dew point dot — teal, on e_sat curve at T_dp */}
            {Number.isFinite(dpFixed) && dpFixed >= -20 && dpFixed <= 40 && (
              <ReferenceDot
                x={dpFixed}
                y={parseFloat(eSat(derived.dp).toFixed(2))}
                r={5}
                fill="#2dd4bf"
                stroke="#1e293b"
                strokeWidth={2}
                label={{ value: 'Dew Pt', position: 'left', fill: '#2dd4bf', fontSize: 10 }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
        <p className="mt-2 text-center text-[10px] text-slate-600">
          e_actual intersects e_sat at T_dp — the point where condensation begins.
          Magnus–Tetens (Alduchov &amp; Eskridge 1996): P₀ = {P0} Pa, a = {A}, b = {B} °C.
        </p>
      </div>

      {/* ── Physics annotations ── */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11px] text-slate-500">
        <div className="rounded-md bg-slate-800/40 p-2">
          <span className="font-mono text-slate-400">e_sat(T)</span> = P₀ · exp(a·T / (T + b))
        </div>
        <div className="rounded-md bg-slate-800/40 p-2">
          <span className="font-mono text-slate-400">e_actual</span> = RH/100 · e_sat(T)
        </div>
        <div className="rounded-md bg-slate-800/40 p-2">
          <span className="font-mono text-slate-400">T_dp</span> = b·ln(e_actual/P₀) / (a − ln(e_actual/P₀))
        </div>
      </div>
    </div>
  );
}
