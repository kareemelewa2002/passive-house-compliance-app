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
} from 'recharts';
import { CheckCircle2, XCircle, Layers } from 'lucide-react';

// ── Physics ────────────────────────────────────────────────────────────────────
// Thermal lag depends only on concrete core — insulation independence phenomenon.
// Calibrated: t=0.20 m → 9.01 h, t=0.35 m → 17.54 h
const calculateLag = (t: number): number => Math.pow(t * 10, 1.19) * 3.95;

// ── Sub-components ────────────────────────────────────────────────────────────

function SliderRow({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
  displayValue,
  note,
  disabled,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  displayValue?: string;
  note?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className={`text-sm font-medium ${disabled ? 'text-slate-500' : 'text-slate-300'}`}>
          {label}
        </label>
        <span
          className={`rounded-md border px-2.5 py-0.5 text-sm font-semibold tabular-nums ${
            disabled
              ? 'border-slate-700 bg-slate-900/40 text-slate-600'
              : 'border-slate-600 bg-slate-900 text-blue-300'
          }`}
        >
          {displayValue ?? value} {unit}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-700 focus:outline-none ${
            disabled ? 'cursor-default opacity-40 accent-slate-600' : 'accent-blue-500'
          }`}
        />
        <div className="mt-1 flex justify-between text-[10px] text-slate-600">
          <span>{min} {unit}</span>
          <span>{max} {unit}</span>
        </div>
      </div>
      {note && (
        <p className="rounded-md border border-amber-800/40 bg-amber-950/30 px-3 py-1.5 text-[11px] leading-relaxed text-amber-400">
          {note}
        </p>
      )}
    </div>
  );
}

// ── Custom tooltip ─────────────────────────────────────────────────────────────
function LagTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-200 shadow-lg">
      <p className="text-slate-400">
        Concrete: <span className="font-semibold tabular-nums text-slate-200">{Number(label).toFixed(2)} m</span>
      </p>
      <p className="text-slate-400">
        Thermal Lag:{' '}
        <span className="font-semibold tabular-nums text-orange-300">
          {payload[0].value.toFixed(1)} h
        </span>
      </p>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function ThermalMassPlayground() {
  const [concreteThickness, setConcreteThickness] = useState(0.15);
  const [insulationThickness, setInsulationThickness] = useState(0.10);

  const thermalLagHours = useMemo(
    () => calculateLag(concreteThickness),
    [concreteThickness]
  );

  const passes = thermalLagHours >= 10;

  // Generate the full curve for rendering
  const curveData = useMemo(() => {
    const points: { thickness: number; lag: number }[] = [];
    for (let t = 0; t <= 0.401; t += 0.01) {
      const rounded = Math.round(t * 100) / 100;
      points.push({ thickness: rounded, lag: calculateLag(rounded) });
    }
    return points;
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {/* Sliders */}
      <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-5">
        <h3 className="mb-5 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Wall Assembly Parameters
        </h3>
        <div className="flex flex-col gap-6">
          <SliderRow
            label="Concrete Core Thickness"
            unit="m"
            value={concreteThickness}
            min={0.00}
            max={0.40}
            step={0.01}
            onChange={setConcreteThickness}
            displayValue={concreteThickness.toFixed(2)}
          />
          <SliderRow
            label="Insulation Thickness"
            unit="m"
            value={insulationThickness}
            min={0.10}
            max={0.30}
            step={0.01}
            onChange={setInsulationThickness}
            displayValue={insulationThickness.toFixed(2)}
            disabled
            note="⚡ Insulation Pivot: This value does not affect thermal lag (Insulation Independence Phenomenon)"
          />
        </div>
        <div className="mt-4 rounded-lg bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-500">
          <span className="font-semibold text-slate-400">Physics note:</span>{' '}
          Thermal lag is governed by the heat capacity of the concrete layer (ρ·c·d).
          Outer insulation shifts the overall U-value but does not alter the time constant
          of the internal mass — hence the insulation independence phenomenon.
        </div>
      </div>

      {/* Chart */}
      <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-5">
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Thermal Lag vs. Concrete Thickness
        </h3>
        <p className="mb-4 text-[11px] text-slate-500">
          Line chart — Passivhaus summer comfort minimum at 10 h.
          Orange dot marks current slider position.
        </p>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={curveData}
              margin={{ top: 12, right: 24, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="thickness"
                type="number"
                domain={[0, 0.40]}
                tickCount={9}
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v: number) => `${v.toFixed(2)}`}
                label={{
                  value: 'Concrete thickness (m)',
                  position: 'insideBottom',
                  offset: -4,
                  fill: '#64748b',
                  fontSize: 11,
                }}
              />
              <YAxis
                domain={[0, 22]}
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v: number) => `${v}h`}
                width={38}
              />
              <Tooltip content={<LagTooltip />} />
              <ReferenceLine
                y={10}
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="5 4"
                label={{
                  value: 'PH Summer Comfort Min (10 h)',
                  position: 'insideTopRight',
                  fill: '#f59e0b',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
              <Line
                type="monotone"
                dataKey="lag"
                stroke="#60a5fa"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4, fill: '#60a5fa', strokeWidth: 0 }}
              />
              <ReferenceDot
                x={concreteThickness}
                y={thermalLagHours}
                r={8}
                fill={passes ? '#10b981' : '#ef4444'}
                stroke={passes ? '#6ee7b7' : '#fca5a5'}
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Live readout */}
        <div
          className={`mt-4 flex items-center gap-3 rounded-xl border px-4 py-3 ${
            passes
              ? 'border-emerald-700 bg-emerald-950/50 text-emerald-300'
              : 'border-red-700 bg-red-950/50 text-red-300'
          }`}
        >
          {passes ? (
            <CheckCircle2 size={20} className="shrink-0" />
          ) : (
            <XCircle size={20} className="shrink-0" />
          )}
          <div>
            <p className="font-bold leading-snug">
              {passes
                ? 'PASS — Summer Comfort Criterion Met'
                : 'FAIL — Below Summer Comfort Minimum'}
            </p>
            <p className="mt-0.5 text-sm opacity-80">
              Thermal lag:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {thermalLagHours.toFixed(1)} h
              </span>
              {passes
                ? ` — ${(thermalLagHours - 10).toFixed(1)} h above 10 h minimum`
                : ` — ${(10 - thermalLagHours).toFixed(1)} h short of 10 h minimum`}
              {' '}(insulation = {insulationThickness.toFixed(2)} m, no effect)
            </p>
          </div>
        </div>
      </div>

      {/* Formula note */}
      <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
          <Layers size={13} className="mr-1.5 inline" />
          Physics Model
        </h3>
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-500">
          <p className="font-semibold text-slate-400">Lag formula (concrete only)</p>
          <p className="mt-1 font-mono">lag = 3.95 × (d_concrete × 10)<sup>1.19</sup>  [hours]</p>
          <p className="mt-2 text-slate-500">
            Calibration: d=0.20 m → 9.01 h · d=0.35 m → 17.54 h
          </p>
          <p className="mt-1 text-slate-500">
            Passivhaus summer comfort threshold: lag ≥ 10 h (EN 15026 / PHPP 9)
          </p>
          <p className="mt-1 text-slate-500">
            Insulation independence: outer EPS/mineral-wool layer shifts U-value but
            does not enter the lag time constant because it stores negligible heat.
          </p>
        </div>
      </div>
    </div>
  );
}
