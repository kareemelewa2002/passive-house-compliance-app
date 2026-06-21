'use client';

import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
  Cell,
} from 'recharts';
import { CheckCircle2, XCircle, Wind } from 'lucide-react';

// ── Static assumptions ────────────────────────────────────────────────────────
const VOLUME_M3 = 420;
const TFA_M2 = 150;
const BASE_TRANSMISSION_KWH_M2A = 12.0;
const DELTA_T_WINTER = 25; // °C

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
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  displayValue?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-300">{label}</label>
        <span className="rounded-md border border-slate-600 bg-slate-900 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-blue-300">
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
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-blue-500 focus:outline-none"
        />
        <div className="mt-1 flex justify-between text-[10px] text-slate-600">
          <span>{min} {unit}</span>
          <span>{max} {unit}</span>
        </div>
      </div>
    </div>
  );
}

type ResultRow = {
  label: string;
  value: string;
  sub?: string;
  highlight?: 'blue' | 'amber' | 'red' | 'green';
};

function ResultTable({ rows }: { rows: ResultRow[] }) {
  const highlightClass: Record<string, string> = {
    blue: 'text-blue-300',
    amber: 'text-amber-300',
    red: 'text-red-400',
    green: 'text-emerald-400',
  };
  return (
    <table className="w-full text-sm">
      <tbody className="divide-y divide-slate-700/50">
        {rows.map(({ label, value, sub, highlight }) => (
          <tr key={label}>
            <td className="py-2 text-slate-400">{label}</td>
            <td className={`py-2 text-right font-mono font-semibold tabular-nums ${highlight ? highlightClass[highlight] : 'text-slate-200'}`}>
              {value}
              {sub && <span className="ml-1 text-[11px] font-normal text-slate-500">{sub}</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ── Custom tooltip ─────────────────────────────────────────────────────────────
function VentTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { name: string; value: number; fill: string }[];
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-200 shadow-lg">
      {payload.map((entry) => (
        <p key={entry.name} className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: entry.fill }}
          />
          <span className="text-slate-400">{entry.name}:</span>
          <span className="font-semibold tabular-nums">{entry.value.toFixed(2)} kWh/m²a</span>
        </p>
      ))}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function VentilationPlayground() {
  const [n50, setN50] = useState(0.6);
  const [hrvEfficiency, setHrvEfficiency] = useState(90);

  const {
    nEff,
    Hv,
    ventilationLossKwhM2a,
    totalHeatingDemand,
    passes,
  } = useMemo(() => {
    // n50/20 rule, with minimum hygienic ventilation floor of 0.3 ACH
    const nEff = Math.max(n50 / 20, 0.3);
    // Ventilation heat-loss coefficient [W/K]: volume × nEff × ρc_air × (1 − η_hrv)
    // ρc_air ≈ 0.33 Wh/(m³·K)
    const Hv = VOLUME_M3 * nEff * 0.33 * (1 - hrvEfficiency / 100);
    // Annual ventilation loss [kWh/m²a] — simplified 8 760 h/yr
    const ventilationLossKwhM2a = (Hv * DELTA_T_WINTER * 8760) / 1000 / TFA_M2;
    const totalHeatingDemand = BASE_TRANSMISSION_KWH_M2A + ventilationLossKwhM2a;
    const passes = totalHeatingDemand <= 15;
    return { nEff, Hv, ventilationLossKwhM2a, totalHeatingDemand, passes };
  }, [n50, hrvEfficiency]);

  // Chart data — single horizontal bar with two stacked segments
  const chartData = [
    {
      name: 'Heating Demand',
      transmission: BASE_TRANSMISSION_KWH_M2A,
      ventilation: ventilationLossKwhM2a,
    },
  ];

  const resultRows: ResultRow[] = [
    {
      label: 'n50 (Airtightness)',
      value: n50.toFixed(1),
      sub: 'ACH',
    },
    {
      label: 'Effective infiltration nEff',
      value: nEff.toFixed(3),
      sub: 'ACH',
      highlight: 'blue',
    },
    {
      label: 'HRV Efficiency',
      value: `${hrvEfficiency}`,
      sub: '%',
    },
    {
      label: 'Ventilation heat-loss coeff. Hv',
      value: Hv.toFixed(2),
      sub: 'W/K',
      highlight: 'amber',
    },
    {
      label: 'Ventilation loss',
      value: ventilationLossKwhM2a.toFixed(2),
      sub: 'kWh/m²a',
      highlight: 'red',
    },
    {
      label: 'Transmission loss (fixed)',
      value: BASE_TRANSMISSION_KWH_M2A.toFixed(1),
      sub: 'kWh/m²a',
    },
    {
      label: 'Total heating demand',
      value: totalHeatingDemand.toFixed(2),
      sub: 'kWh/m²a',
      highlight: passes ? 'green' : 'red',
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Sliders */}
      <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-5">
        <h3 className="mb-5 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Ventilation Parameters
        </h3>
        <div className="flex flex-col gap-6">
          <SliderRow
            label="Airtightness (n50)"
            unit="ACH"
            value={n50}
            min={0}
            max={10}
            step={0.1}
            onChange={setN50}
            displayValue={n50.toFixed(1)}
          />
          <SliderRow
            label="HRV Efficiency"
            unit="%"
            value={hrvEfficiency}
            min={0}
            max={100}
            step={1}
            onChange={setHrvEfficiency}
          />
        </div>
        <div className="mt-4 rounded-lg bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-500">
          <span className="font-semibold text-slate-400">Static assumptions:</span>{' '}
          Volume = {VOLUME_M3} m³ · TFA = {TFA_M2} m² · Transmission loss = {BASE_TRANSMISSION_KWH_M2A} kWh/m²a (fixed) · ΔT_winter = {DELTA_T_WINTER} °C
        </div>
      </div>

      {/* Chart */}
      <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-5">
        <h3 className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Heating Demand Breakdown
        </h3>
        <p className="mb-4 text-[11px] text-slate-500">
          Stacked horizontal bar — Passivhaus limit at 15 kWh/m²a.
        </p>
        <div className="h-[180px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={chartData}
              margin={{ top: 8, right: 80, left: 8, bottom: 8 }}
            >
              <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#2d3748" />
              <XAxis
                type="number"
                domain={[0, Math.max(totalHeatingDemand * 1.25, 18)]}
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v: number) => `${v.toFixed(0)}`}
                label={{
                  value: 'kWh/m²a',
                  position: 'insideRight',
                  offset: -4,
                  fill: '#64748b',
                  fontSize: 11,
                }}
              />
              <YAxis
                type="category"
                dataKey="name"
                stroke="#64748b"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                width={100}
              />
              <Tooltip content={<VentTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                formatter={(value) => (
                  <span className="text-slate-300">{value}</span>
                )}
              />
              <ReferenceLine
                x={15}
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="5 4"
                label={{
                  value: 'PH Limit ≤15',
                  position: 'right',
                  fill: '#f59e0b',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
              <Bar
                dataKey="transmission"
                name="Transmission Loss"
                stackId="demand"
                fill="#475569"
                radius={[4, 0, 0, 4]}
              />
              <Bar
                dataKey="ventilation"
                name="Ventilation Loss"
                stackId="demand"
                radius={[0, 4, 4, 0]}
              >
                {chartData.map((_, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={passes ? '#f97316' : '#ef4444'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Pass/Fail Banner */}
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
              {passes ? 'PASS — Passivhaus Compliant' : 'FAIL — Exceeds Passivhaus Limit'}
            </p>
            <p className="mt-0.5 text-sm opacity-80">
              Total heating demand:{' '}
              <span className="font-mono font-semibold tabular-nums">
                {totalHeatingDemand.toFixed(2)} kWh/m²a
              </span>
              {passes
                ? ` — ${(15 - totalHeatingDemand).toFixed(2)} kWh/m²a margin to limit`
                : ` — ${(totalHeatingDemand - 15).toFixed(2)} kWh/m²a above the 15 kWh/m²a limit`}
            </p>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-5">
        <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
          Computed Results
        </h3>
        <ResultTable rows={resultRows} />

        {/* Formula note */}
        <div className="mt-4 rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-500">
          <p className="font-semibold text-slate-400">Physics formulas</p>
          <p className="mt-1">nEff = max(n50 / 20, 0.3) [ACH]</p>
          <p>Hv = V × nEff × 0.33 × (1 − η) [W/K]</p>
          <p>Qv = Hv × ΔT × 8760 / 1000 / TFA [kWh/m²a]</p>
          <p>Q_total = Q_transmission + Qv</p>
        </div>
      </div>
    </div>
  );
}
