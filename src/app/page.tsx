"use client";

import { useState } from "react";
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
  Loader2,
} from "lucide-react";

// ── Static placeholder data ──────────────────────────────────────────────────

type ProfileChartPoint = {
  cumulativeR: number;
  temp: number;
  dewPoint: number;
  label: string;
  layerResistanceM2K: number;
  thicknessMm: number | null;
};

const PROFILE_DATA: ProfileChartPoint[] = [
  {
    cumulativeR: 0,
    temp: 20.0,
    dewPoint: 9.3,
    label: "Indoor air",
    layerResistanceM2K: 0,
    thicknessMm: null,
  },
  {
    cumulativeR: 0.13,
    temp: 19.1,
    dewPoint: 9.3,
    label: "Inner surface (Rsi)",
    layerResistanceM2K: 0.13,
    thicknessMm: null,
  },
  {
    cumulativeR: 0.16,
    temp: 18.9,
    dewPoint: 9.3,
    label: "Plaster Layer",
    layerResistanceM2K: 0.03,
    thicknessMm: 15,
  },
  {
    cumulativeR: 0.36,
    temp: 18.1,
    dewPoint: 9.3,
    label: "Brickwork",
    layerResistanceM2K: 0.2,
    thicknessMm: 240,
  },
  {
    cumulativeR: 7.86,
    temp: 9.5,
    dewPoint: 9.3,
    label: "Insulation (Mineral Wool)",
    layerResistanceM2K: 7.5,
    thicknessMm: 300,
  },
  {
    cumulativeR: 7.94,
    temp: -10.0,
    dewPoint: 9.3,
    label: "Outdoor air",
    layerResistanceM2K: 0.04,
    thicknessMm: null,
  },
];

const PROFILE_LAYER_LEGEND = [
  { name: "Plaster Layer", colorClass: "bg-yellow-200/40" },
  { name: "Brickwork", colorClass: "bg-orange-300/40" },
  { name: "Insulation (Mineral Wool)", colorClass: "bg-yellow-400/40" },
] as const;

function TemperatureProfileTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: ProfileChartPoint }[];
}) {
  if (!active || !payload?.length) return null;
  const pt = payload[0]!.payload;
  const thicknessLabel =
    pt.thicknessMm != null
      ? `${pt.thicknessMm} mm`
      : pt.label.includes("surface") || pt.label.includes("air")
        ? "n/a (surface film)"
        : "—";

  return (
    <div className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-200 shadow-lg">
      <p className="font-semibold text-slate-100">
        Layer / interface: {pt.label}
      </p>
      <p className="mt-1 text-slate-400">
        Thickness:{" "}
        <span className="tabular-nums text-slate-200">{thicknessLabel}</span>
      </p>
      <p className="text-slate-400">
        Layer ΔR:{" "}
        <span className="tabular-nums text-slate-200">
          {pt.layerResistanceM2K.toFixed(2)} m²·K/W
        </span>
      </p>
      <p className="text-slate-400">
        Cumulative R:{" "}
        <span className="tabular-nums text-slate-200">
          {pt.cumulativeR.toFixed(2)} m²·K/W
        </span>
      </p>
      <p className="text-slate-400">
        Temperature:{" "}
        <span className="tabular-nums text-blue-300">{pt.temp.toFixed(1)} °C</span>
      </p>
      <p className="text-slate-400">
        Dew point:{" "}
        <span className="tabular-nums text-cyan-300">
          {pt.dewPoint.toFixed(1)} °C
        </span>
      </p>
    </div>
  );
}

const CLIMATE_ZONES = [
  "Cairo-Almaza (Hot Arid)",
  "Central Europe - Würzburg (Temperate Continental)",
  "Nordic Subarctic - Oslo (Severe Winter)",
  "US Southwest - Phoenix (Extreme Desert Load)",
  "Maritime Temperate - London (Overcast/Mild)",
  "Equatorial Tropical - Singapore (Constant Core)",
] as const;

type DashboardInputs = {
  climateZoneId: number;
  indoorTemperatureC: number;
  orientationDeg: number;
  treatedFloorAreaM2: number;
  interiorVolumeM3: number;
  indoorRhPercent: number;
  windowAreaM2: number;
  ach: number;
  hrvEfficiencyPercent: number;
};

type InputErrors = Partial<Record<keyof DashboardInputs, string>>;

const DEFAULT_INPUTS: DashboardInputs = {
  climateZoneId: 1,
  indoorTemperatureC: 20,
  orientationDeg: 180,
  treatedFloorAreaM2: 150,
  interiorVolumeM3: 375,
  indoorRhPercent: 50,
  windowAreaM2: 12,
  ach: 0.3,
  hrvEfficiencyPercent: 85,
};

function numberInputValue(n: number): string | number {
  return Number.isFinite(n) ? n : "";
}

function validateInputs(state: DashboardInputs): InputErrors {
  const errors: InputErrors = {};

  if (
    !Number.isInteger(state.climateZoneId) ||
    state.climateZoneId < 0 ||
    state.climateZoneId >= CLIMATE_ZONES.length
  ) {
    errors.climateZoneId = "Select a climate zone.";
  }

  if (!Number.isFinite(state.indoorTemperatureC)) {
    errors.indoorTemperatureC = "Enter a valid temperature.";
  } else if (state.indoorTemperatureC < -10 || state.indoorTemperatureC > 50) {
    errors.indoorTemperatureC = "Temperature must be between −10 and 50 °C.";
  }

  if (!Number.isFinite(state.orientationDeg)) {
    errors.orientationDeg = "Enter a valid orientation.";
  } else if (state.orientationDeg < 0) {
    errors.orientationDeg = "Orientation must be at least 0°.";
  } else if (state.orientationDeg >= 360) {
    errors.orientationDeg = "Orientation must be less than 360°.";
  }

  if (!Number.isFinite(state.treatedFloorAreaM2) || state.treatedFloorAreaM2 <= 0) {
    errors.treatedFloorAreaM2 = "Treated floor area must be greater than 0.";
  }

  if (!Number.isFinite(state.interiorVolumeM3) || state.interiorVolumeM3 <= 0) {
    errors.interiorVolumeM3 = "Interior volume must be greater than 0.";
  }

  if (!Number.isFinite(state.indoorRhPercent)) {
    errors.indoorRhPercent = "Enter a valid relative humidity.";
  } else if (state.indoorRhPercent <= 0) {
    errors.indoorRhPercent = "Indoor RH must be greater than 0%.";
  } else if (state.indoorRhPercent > 100) {
    errors.indoorRhPercent = "Indoor RH must be at most 100%.";
  }

  if (!Number.isFinite(state.windowAreaM2) || state.windowAreaM2 < 0) {
    errors.windowAreaM2 = "Window area must be 0 or greater.";
  }

  if (!Number.isFinite(state.ach) || state.ach <= 0) {
    errors.ach = "ACH must be greater than 0.";
  }

  if (!Number.isFinite(state.hrvEfficiencyPercent)) {
    errors.hrvEfficiencyPercent = "Enter a valid HRV efficiency.";
  } else if (state.hrvEfficiencyPercent < 0) {
    errors.hrvEfficiencyPercent = "HRV efficiency must be at least 0%.";
  } else if (state.hrvEfficiencyPercent > 100) {
    errors.hrvEfficiencyPercent = "HRV efficiency must be at most 100%.";
  }

  return errors;
}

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
  error,
  children,
}: {
  label: string;
  unit?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm text-slate-300 min-w-0 flex-1">{label}</label>
        <div className="flex items-center gap-1.5 shrink-0">
          {children}
          {unit && <span className="text-xs text-slate-500 w-14">{unit}</span>}
        </div>
      </div>
      {error && (
        <p className="text-xs text-red-400 mt-0.5 text-right">{error}</p>
      )}
    </div>
  );
}

function inputClass(disabled = false, hasError = false) {
  const border = hasError ? "border-red-500" : "border-slate-600";
  const focus = hasError ? "focus:border-red-500" : "focus:border-blue-500";
  return `w-28 rounded-md border ${border} bg-slate-900 px-2 py-1 text-sm text-slate-200 ${focus} focus:outline-none${disabled ? " opacity-60 cursor-not-allowed" : ""}`;
}

function selectClass(disabled = false, hasError = false) {
  const border = hasError ? "border-red-500" : "border-slate-600";
  const focus = hasError ? "focus:border-red-500" : "focus:border-blue-500";
  return `w-48 rounded-md border ${border} bg-slate-900 px-2 py-1 text-sm text-slate-200 ${focus} focus:outline-none${disabled ? " opacity-60 cursor-not-allowed" : ""}`;
}

function SimulationOverlay({ label }: { label: string }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-[#0d1520]/80 backdrop-blur-[2px]">
      <Loader2 size={28} className="animate-spin text-blue-400" />
      <p className="text-sm font-medium text-slate-200">{label}</p>
    </div>
  );
}

function KpiSkeleton() {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-4 flex flex-col gap-2 animate-pulse">
      <div className="h-3 w-24 rounded bg-slate-700" />
      <div className="h-8 w-20 rounded bg-slate-700 mt-1" />
      <div className="h-2.5 w-28 rounded bg-slate-700/80" />
    </div>
  );
}

type KpiStatus = "pass" | "fail" | "warn" | "neutral";

function KpiCard({
  icon,
  label,
  value,
  unit,
  target,
  status,
  valueSize = "large",
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  unit: string;
  target?: string;
  status: KpiStatus;
  valueSize?: "large" | "compact";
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
        <span
          className={
            valueSize === "large"
              ? "text-3xl font-bold tabular-nums"
              : "text-sm font-semibold leading-snug"
          }
        >
          {value}
        </span>
        {unit && (
          <span className="text-sm opacity-60 mb-0.5">{unit}</span>
        )}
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

const SIMULATION_DELAY_MS = 2000;

export default function Dashboard() {
  const [isSimulating, setIsSimulating] = useState(false);
  const [inputs, setInputs] = useState<DashboardInputs>(DEFAULT_INPUTS);
  const [errors, setErrors] = useState<InputErrors>(() =>
    validateInputs(DEFAULT_INPUTS),
  );

  const hasValidationErrors = Object.keys(errors).length > 0;

  function updateInputs(patch: Partial<DashboardInputs>) {
    setInputs((prev) => {
      const next = { ...prev, ...patch };
      setErrors(validateInputs(next));
      return next;
    });
  }

  async function handleRunSimulation() {
    const nextErrors = validateInputs(inputs);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSimulating(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, SIMULATION_DELAY_MS));
    } finally {
      setIsSimulating(false);
    }
  }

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
        <div
          className={`flex flex-col gap-4${isSimulating ? " opacity-75" : ""}`}
        >
          {hasValidationErrors && (
            <p className="text-xs text-red-400 bg-red-950/40 border border-red-800 rounded-md px-3 py-2">
              Fix highlighted inputs before running simulation.
            </p>
          )}

          <Card title="Location">
            <InputRow label="Climate Zone" error={errors.climateZoneId}>
              <select
                className={selectClass(isSimulating, !!errors.climateZoneId)}
                value={inputs.climateZoneId}
                onChange={(e) =>
                  updateInputs({ climateZoneId: Number(e.target.value) })
                }
                disabled={isSimulating}
              >
                <option value={-1} disabled>
                  Select climate zone…
                </option>
                {CLIMATE_ZONES.map((z, id) => (
                  <option key={z} value={id}>
                    {z}
                  </option>
                ))}
              </select>
            </InputRow>
            <InputRow
              label="Indoor Temperature"
              unit="°C"
              error={errors.indoorTemperatureC}
            >
              <input
                className={inputClass(
                  isSimulating,
                  !!errors.indoorTemperatureC,
                )}
                type="number"
                value={numberInputValue(inputs.indoorTemperatureC)}
                onChange={(e) =>
                  updateInputs({
                    indoorTemperatureC:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                disabled={isSimulating}
              />
            </InputRow>
            <InputRow
              label="Orientation"
              unit="deg"
              error={errors.orientationDeg}
            >
              <input
                className={inputClass(isSimulating, !!errors.orientationDeg)}
                type="number"
                value={numberInputValue(inputs.orientationDeg)}
                onChange={(e) =>
                  updateInputs({
                    orientationDeg:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                min={0}
                max={359}
                disabled={isSimulating}
              />
            </InputRow>
          </Card>

          <Card title="Building Geometry">
            <InputRow
              label="Treated Floor Area"
              unit="m²"
              error={errors.treatedFloorAreaM2}
            >
              <input
                className={inputClass(
                  isSimulating,
                  !!errors.treatedFloorAreaM2,
                )}
                type="number"
                value={numberInputValue(inputs.treatedFloorAreaM2)}
                onChange={(e) =>
                  updateInputs({
                    treatedFloorAreaM2:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                disabled={isSimulating}
              />
            </InputRow>
            <InputRow
              label="Interior Volume"
              unit="m³"
              error={errors.interiorVolumeM3}
            >
              <input
                className={inputClass(
                  isSimulating,
                  !!errors.interiorVolumeM3,
                )}
                type="number"
                value={numberInputValue(inputs.interiorVolumeM3)}
                onChange={(e) =>
                  updateInputs({
                    interiorVolumeM3:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                disabled={isSimulating}
              />
            </InputRow>
            <InputRow label="Indoor RH" unit="%" error={errors.indoorRhPercent}>
              <input
                className={inputClass(isSimulating, !!errors.indoorRhPercent)}
                type="number"
                value={numberInputValue(inputs.indoorRhPercent)}
                onChange={(e) =>
                  updateInputs({
                    indoorRhPercent:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                min={1}
                max={100}
                disabled={isSimulating}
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
            <button
              type="button"
              disabled={isSimulating}
              className="mt-2 w-full rounded-md border border-dashed border-slate-600 py-1.5 text-xs text-slate-500 hover:border-slate-400 hover:text-slate-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-600 disabled:hover:text-slate-500"
            >
              + Add Layer
            </button>
          </Card>

          <Card title="Windows & Ventilation">
            <InputRow label="Window Typology">
              <select
                className={selectClass(isSimulating)}
                defaultValue={WINDOW_TYPOLOGIES[0]}
                disabled={isSimulating}
              >
                {WINDOW_TYPOLOGIES.map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
            </InputRow>
            <InputRow label="Window Area" unit="m²" error={errors.windowAreaM2}>
              <input
                className={inputClass(isSimulating, !!errors.windowAreaM2)}
                type="number"
                value={numberInputValue(inputs.windowAreaM2)}
                onChange={(e) =>
                  updateInputs({
                    windowAreaM2:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                disabled={isSimulating}
              />
            </InputRow>
            <InputRow label="Air Changes / Hour" unit="ACH" error={errors.ach}>
              <input
                className={inputClass(isSimulating, !!errors.ach)}
                type="number"
                value={numberInputValue(inputs.ach)}
                onChange={(e) =>
                  updateInputs({
                    ach: e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                step={0.05}
                disabled={isSimulating}
              />
            </InputRow>
            <InputRow
              label="HRV Efficiency"
              unit="%"
              error={errors.hrvEfficiencyPercent}
            >
              <input
                className={inputClass(
                  isSimulating,
                  !!errors.hrvEfficiencyPercent,
                )}
                type="number"
                value={numberInputValue(inputs.hrvEfficiencyPercent)}
                onChange={(e) =>
                  updateInputs({
                    hrvEfficiencyPercent:
                      e.target.value === "" ? NaN : Number(e.target.value),
                  })
                }
                min={0}
                max={100}
                disabled={isSimulating}
              />
            </InputRow>
          </Card>

          <button
            type="button"
            onClick={handleRunSimulation}
            disabled={isSimulating || hasValidationErrors}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold py-3 text-sm transition-colors disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:bg-blue-600 flex items-center justify-center gap-2"
          >
            {isSimulating ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Running simulation…
              </>
            ) : (
              "Run Simulation"
            )}
          </button>
        </div>

        {/* ── MIDDLE: Visualization ───────────────────────── */}
        <div className="relative flex flex-1 min-w-0 flex-col gap-4">
          {isSimulating && (
            <SimulationOverlay label="Running simulation…" />
          )}
          <Card title="Temperature & Dew Point Profile" className="flex-1 min-w-0">
            <p className="text-xs text-slate-500 mb-3">
              X-axis: Cumulative Thermal Resistance (m²·K/W) — temperature
              varies linearly under steady-state conduction.
            </p>
            <div className="min-w-0 w-full">
            <ResponsiveContainer width="100%" height={360}>
              <LineChart
                data={PROFILE_DATA}
                margin={{ top: 10, right: 20, left: 0, bottom: 28 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
                <XAxis
                  type="number"
                  dataKey="cumulativeR"
                  scale="linear"
                  domain={[0, (dataMax: number) => dataMax]}
                  padding={{ left: 20, right: 20 }}
                  tickCount={8}
                  stroke="#64748b"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  tickFormatter={(v) => Number(v).toFixed(2)}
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
                <Tooltip content={<TemperatureProfileTooltip />} />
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
                  dot={{ r: 6, fill: "#3b82f6" }}
                  activeDot={{ r: 10 }}
                />
              </LineChart>
            </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-700/60 pt-2">
              <span className="text-[10px] uppercase tracking-wider text-slate-500">
                Layers
              </span>
              {PROFILE_LAYER_LEGEND.map(({ name, colorClass }) => (
                <div key={name} className="flex items-center gap-1.5 text-xs text-slate-400">
                  <div className={`h-3 w-3 rounded-sm shrink-0 ${colorClass}`} />
                  <span>{name}</span>
                </div>
              ))}
            </div>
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
        <div className="relative flex flex-col gap-3">
          {isSimulating && (
            <SimulationOverlay label="Updating results…" />
          )}
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 px-1">
            Simulation Results
          </h2>

          {isSimulating ? (
            <>
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
              <KpiSkeleton />
            </>
          ) : (
            <>
              <KpiCard
                icon={<Thermometer size={13} />}
                label="Annual Heating"
                value="12.5"
                unit="kWh/m²a"
                target="≤ 15 kWh/m²a"
                status="pass"
              />
              <KpiCard
                icon={<Sun size={13} />}
                label="Annual Cooling"
                value="18.2"
                unit="kWh/m²a"
                target="≤ 15 kWh/m²a"
                status="fail"
              />
              <KpiCard
                icon={<Droplets size={13} />}
                label="Winter Hygiene"
                value="PASS - No Condensation"
                unit=""
                status="pass"
                valueSize="compact"
              />
              <KpiCard
                icon={<Sun size={13} />}
                label="Summer Health Status"
                value="PASS - Lag: 10.5h, Mass: 3.2M J/m²K"
                unit=""
                status="pass"
                valueSize="compact"
              />
              <KpiCard
                icon={<Wind size={13} />}
                label="Effective U-Value"
                value="0.12"
                unit="W/m²K"
                target="Ū < 0.15"
                status="pass"
              />
            </>
          )}

          <div
            className={`mt-1 border-t border-slate-700 pt-3${isSimulating ? " opacity-40 pointer-events-none" : ""}`}
          >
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

          <Card
            title="Thermal Mass"
            className={isSimulating ? "opacity-40 pointer-events-none" : ""}
          >
            <div className="text-2xl font-bold text-slate-100 tabular-nums">
              {isSimulating ? (
                <span className="inline-block h-8 w-32 animate-pulse rounded bg-slate-700" />
              ) : (
                "3,994,200"
              )}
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
