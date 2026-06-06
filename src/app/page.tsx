"use client";

import { useEffect, useState } from "react";
import {
  fetchAllMaterialsAction,
  getClimateZonesAction,
  getWindowTypologiesAction,
  runSimulationAction,
  type SimulationKpis,
  type SimulationResult,
} from "./actions";
import IfcViewer from "../components/IfcViewer";
import type { IfcExtractedData } from "../lib/ifcTypes";
import { resolveKpiDiagnosticLines } from "../lib/kpiDiagnostics";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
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
  Trash2,
  ChevronDown,
} from "lucide-react";

// ── Static placeholder data ──────────────────────────────────────────────────

type ProfileChartPoint = {
  nodeIndex: number;
  interfaceName: string;
  cumulativeR?: number;
  cumulativeThicknessMm: number;
  temp: number;
  dewPoint: number;
  label: string;
  layerResistanceM2K: number;
  thicknessMm: number | null;
  vaporPressurePa?: number;
  saturationPressurePa?: number;
};

const PROFILE_DATA: ProfileChartPoint[] = [
  {
    nodeIndex: 0,
    interfaceName: "Indoor Air",
    cumulativeR: 0,
    cumulativeThicknessMm: 0,
    temp: 20.0,
    dewPoint: 9.3,
    label: "Indoor air",
    layerResistanceM2K: 0,
    thicknessMm: null,
    vaporPressurePa: 1169,
    saturationPressurePa: 2337,
  },
  {
    nodeIndex: 1,
    interfaceName: "Inner Surface",
    cumulativeR: 0.13,
    cumulativeThicknessMm: 0,
    temp: 19.1,
    dewPoint: 9.3,
    label: "Inner surface (Rsi)",
    layerResistanceM2K: 0.13,
    thicknessMm: null,
    vaporPressurePa: 1100,
    saturationPressurePa: 2200,
  },
  {
    nodeIndex: 2,
    interfaceName: "Gypsum Plaster",
    cumulativeR: 0.16,
    cumulativeThicknessMm: 15,
    temp: 18.9,
    dewPoint: 9.3,
    label: "Gypsum Plaster",
    layerResistanceM2K: 0.03,
    thicknessMm: 15,
    vaporPressurePa: 1080,
    saturationPressurePa: 2150,
  },
  {
    nodeIndex: 3,
    interfaceName: "Solid Brick",
    cumulativeR: 0.36,
    cumulativeThicknessMm: 255,
    temp: 18.1,
    dewPoint: 9.3,
    label: "Solid Brick",
    layerResistanceM2K: 0.2,
    thicknessMm: 240,
    vaporPressurePa: 950,
    saturationPressurePa: 2080,
  },
  {
    nodeIndex: 4,
    interfaceName: "Insulation Layer",
    cumulativeR: 7.86,
    cumulativeThicknessMm: 555,
    temp: 9.5,
    dewPoint: 9.3,
    label: "Mineral Wool",
    layerResistanceM2K: 7.5,
    thicknessMm: 300,
    vaporPressurePa: 620,
    saturationPressurePa: 1200,
  },
  {
    nodeIndex: 5,
    interfaceName: "Outdoor Air",
    cumulativeR: 7.9,
    cumulativeThicknessMm: 555,
    temp: -10.0,
    dewPoint: 9.3,
    label: "Outdoor air",
    layerResistanceM2K: 0.04,
    thicknessMm: null,
    vaporPressurePa: 286,
    saturationPressurePa: 286,
  },
];

type MaterialOption = { id: number; name: string; type: string };

type WallLayerState = {
  id: number;
  materialId: number;
  name: string;
  thickness_mm: number;
};

const DEFAULT_WALL_LAYERS: WallLayerState[] = [
  { id: 1, materialId: 131, name: "Gypsum Plaster", thickness_mm: 15 },
  { id: 2, materialId: 113, name: "Solid Brick", thickness_mm: 240 },
  { id: 3, materialId: 101, name: "Mineral Wool", thickness_mm: 300 },
];

const MATERIAL_COLOR_CLASS: Record<string, string> = {
  "Gypsum Plaster": "bg-yellow-200/40",
  "Solid Brick": "bg-orange-300/40",
  "Mineral Wool": "bg-yellow-400/40",
  "PE Vapor Barrier Foil": "bg-sky-200/40",
  "Reinforced Concrete": "bg-slate-400/40",
  "Timber Softwood": "bg-amber-600/40",
  "AAC (Autoclaved Aerated Concrete)": "bg-slate-500/40",
};

function materialSwatchStyle(
  name: string,
  colorHex?: string | null,
): { className?: string; style?: React.CSSProperties } {
  if (colorHex) {
    return { style: { backgroundColor: colorHex } };
  }
  return { className: MATERIAL_COLOR_CLASS[name] ?? "bg-slate-500/40" };
}

function TemperatureProfileTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: ProfileChartPoint }[];
}) {
  if (!active || !payload?.length) return null;
  const pt = payload[0]!.payload;
  const safeFixed = (value: number | null | undefined, digits: number): string =>
    Number.isFinite(value) ? Number(value).toFixed(digits) : "n/a";
  const depthLabel = `${safeFixed(pt.cumulativeThicknessMm, 2)} mm`;

  return (
    <div className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs text-slate-200 shadow-lg">
      <p className="font-semibold text-slate-100">
        Interface: {pt.interfaceName ?? pt.label}
      </p>
      <p className="mt-1 text-slate-400">
        Depth:{" "}
        <span className="tabular-nums text-slate-200">{depthLabel}</span>
      </p>
      {pt.thicknessMm != null && (
        <p className="text-slate-400">
          Layer thickness:{" "}
          <span className="tabular-nums text-slate-200">{pt.thicknessMm} mm</span>
        </p>
      )}
      <p className="text-slate-400">
        Temperature:{" "}
        <span className="tabular-nums text-blue-300">{safeFixed(pt.temp, 1)} °C</span>
      </p>
      <p className="text-slate-400">
        Cumulative R:{" "}
        <span className="tabular-nums text-violet-300">
          {safeFixed(pt.cumulativeR, 2)} m²K/W
        </span>
      </p>
      {pt.vaporPressurePa != null && (
        <p className="text-slate-400">
          Vapor pressure p:{" "}
          <span className="tabular-nums text-emerald-300">
            {safeFixed(pt.vaporPressurePa, 1)} Pa
          </span>
        </p>
      )}
      {pt.saturationPressurePa != null && (
        <p className="text-slate-400">
          Saturation p_sat:{" "}
          <span className="tabular-nums text-amber-300">
            {safeFixed(pt.saturationPressurePa, 1)} Pa
          </span>
        </p>
      )}
    </div>
  );
}

type ClimateZoneOption = { id: number; name: string };
type WindowTypologyOption = { id: number; name: string };

const PREFERRED_WINDOW_TYPOLOGY_NAMES = [
  "Single Glazed Air",
  "Double Glazed Air",
  "Double Glazed Argon",
  "Triple Glazed Argon",
  "PH-Certified Triple Wood",
] as const;

const CLIMATE_LABEL_OVERRIDES: Record<string, string> = {
  "central europe - würzburg (temperate continental)": "Central Europe - Würzburg",
  "cairo-almaza (hot arid)": "Hot Arid - Cairo",
  "nordic subarctic - oslo (severe winter)": "Nordic Subarctic - Oslo",
};

function normalizeName(value: string): string {
  return value.trim().toLowerCase();
}

function getClimateLabel(zoneName: string): string {
  return CLIMATE_LABEL_OVERRIDES[normalizeName(zoneName)] ?? zoneName;
}

type DashboardInputs = {
  climateZoneId: number;
  selectedMonthIndex: number;
  indoorTemperatureC: number;
  orientationDeg: number;
  treatedFloorAreaM2: number;
  interiorVolumeM3: number;
  indoorRhPercent: number;
  windowTypologyId: number;
  windowAreaM2: number;
  ach: number;
  hrvEfficiencyPercent: number;
};

type InputErrors = Partial<Record<keyof DashboardInputs, string>>;

const DEFAULT_INPUTS: DashboardInputs = {
  climateZoneId: 2,
  selectedMonthIndex: 0,
  indoorTemperatureC: 20,
  orientationDeg: 180,
  treatedFloorAreaM2: 150,
  interiorVolumeM3: 375,
  indoorRhPercent: 50,
  windowTypologyId: 1,
  windowAreaM2: 12,
  ach: 0.3,
  hrvEfficiencyPercent: 85,
};

function numberInputValue(n: number): string | number {
  return Number.isFinite(n) ? n : "";
}

function validateInputs(
  state: DashboardInputs,
  climateZones: ClimateZoneOption[],
  windowTypologies: WindowTypologyOption[],
): InputErrors {
  const errors: InputErrors = {};

  if (
    !Number.isInteger(state.climateZoneId) ||
    !climateZones.some((zone) => zone.id === state.climateZoneId)
  ) {
    errors.climateZoneId = "Select a climate zone.";
  }
  if (
    !Number.isInteger(state.selectedMonthIndex) ||
    state.selectedMonthIndex < 0 ||
    state.selectedMonthIndex > 11
  ) {
    errors.selectedMonthIndex = "Select a valid simulation month.";
  }

  if (
    !Number.isInteger(state.windowTypologyId) ||
    !windowTypologies.some((typology) => typology.id === state.windowTypologyId)
  ) {
    errors.windowTypologyId = "Select a window typology.";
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

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const PLACEHOLDER_MONTHLY_DATA = MONTH_NAMES.map((month, index) => ({
  month,
  heating: [31, 18, 12, 6, 2, 0, 0, 0, 3, 8, 20, 28][index] ?? 0,
  cooling: [0, 0, 1, 3, 8, 16, 24, 22, 14, 6, 1, 0][index] ?? 0,
}));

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
    <div
      aria-hidden="true"
      className="pointer-events-auto absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-[#0d1520]/80 backdrop-blur-[2px]"
    >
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
  reason,
  detailedReport,
  suggestions,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  unit: string;
  target?: string;
  status: KpiStatus;
  valueSize?: "large" | "compact";
  reason?: string;
  detailedReport?: string[];
  suggestions?: string[];
}) {
  const [isOpen, setIsOpen] = useState(false);
  const hasDetailedReport = (detailedReport?.length ?? 0) > 0;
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
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-70">
          {icon}
          <span className="truncate">{label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <StatusIcon size={16} className="opacity-80" />
          {hasDetailedReport && (
            <button
              type="button"
              onClick={() => setIsOpen((open) => !open)}
              className="flex items-center gap-0.5 rounded-md border border-slate-600/70 bg-slate-900/60 px-1.5 py-0.5 text-[10px] font-medium text-slate-200 hover:bg-slate-800/80 transition-colors"
              aria-expanded={isOpen}
              aria-label={isOpen ? `Collapse ${label} diagnostics` : `Expand ${label} diagnostics`}
            >
              <span>Details</span>
              <ChevronDown
                size={14}
                className={`transition-transform ${isOpen ? "rotate-180" : "rotate-0"}`}
              />
            </button>
          )}
        </div>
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
      {reason && <p className="text-sm text-slate-400 mt-1">{reason}</p>}
      {hasDetailedReport && isOpen && (
        <div className="bg-slate-900 rounded p-3 mt-3 text-xs text-slate-300">
          {detailedReport!.map((line, index) => (
            <p key={`${label}-line-${index}`}>- {line}</p>
          ))}
          {status === "fail" && (suggestions?.length ?? 0) > 0 && (
            <>
              <p className="text-amber-400 font-semibold mt-3">Smart Recommendations:</p>
              {suggestions!.map((suggestion, index) => (
                <p
                  key={`${label}-suggestion-${index}`}
                  className="text-amber-300 text-xs"
                >
                  - {suggestion}
                </p>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function WallLayerEditorRow({
  layer,
  materials,
  disabled,
  onMaterialChange,
  onThicknessChange,
  onRemove,
}: {
  layer: WallLayerState;
  materials: MaterialOption[];
  disabled: boolean;
  onMaterialChange: (materialId: number, name: string) => void;
  onThicknessChange: (thickness_mm: number) => void;
  onRemove: () => void;
}) {
  const swatch = materialSwatchStyle(layer.name);
  const materialsByType = materials.reduce<Record<string, MaterialOption[]>>(
    (groups, current) => {
      groups[current.type] = groups[current.type] ?? [];
      groups[current.type].push(current);
      return groups;
    },
    {},
  );

  return (
    <div className="flex items-center gap-2 py-1 text-sm">
      <div
        className={`h-6 w-3 shrink-0 rounded-sm ${swatch.className ?? ""}`}
        style={swatch.style}
      />
      <select
        className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-900 px-1.5 py-1 text-xs text-slate-200 focus:border-blue-500 focus:outline-none disabled:opacity-60"
        value={layer.materialId}
        onChange={(e) => {
          const materialId = Number(e.target.value);
          const selected = materials.find((m) => m.id === materialId);
          if (!selected) {
            return;
          }
          onMaterialChange(materialId, selected.name);
        }}
        disabled={disabled || materials.length === 0}
      >
        {Object.entries(materialsByType).map(([type, options]) => (
          <optgroup key={type} label={type}>
            {options.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <input
        type="number"
        min={1}
        className="w-16 shrink-0 border-b border-slate-600 bg-transparent text-right text-sm text-slate-200 focus:outline-none focus:border-blue-500 disabled:opacity-60"
        value={layer.thickness_mm}
        onChange={(e) => {
          const parsed = parseInt(e.target.value, 10);
          onThicknessChange(Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
        }}
        disabled={disabled}
      />
      <span className="w-6 shrink-0 text-xs text-slate-500">mm</span>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className="shrink-0 rounded p-1 text-slate-500 hover:text-red-400 disabled:opacity-40 disabled:cursor-not-allowed"
        aria-label={`Remove ${layer.name}`}
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [isSimulating, setIsSimulating] = useState(false);
  const [inputs, setInputs] = useState<DashboardInputs>(DEFAULT_INPUTS);
  const [climateZones, setClimateZones] = useState<ClimateZoneOption[]>([]);
  const [windowTypologies, setWindowTypologies] = useState<WindowTypologyOption[]>(
    [],
  );
  const [results, setResults] = useState<SimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<InputErrors>({});
  const [materials, setMaterials] = useState<MaterialOption[]>([]);
  const [wallLayers, setWallLayers] = useState<WallLayerState[]>(DEFAULT_WALL_LAYERS);
  const [nextLayerId, setNextLayerId] = useState(DEFAULT_WALL_LAYERS.length + 1);
  const [ifcImportNotice, setIfcImportNotice] = useState<string | null>(null);
  const [ifcImportIsWarning, setIfcImportIsWarning] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadOptions() {
      try {
        const [zones, typologies, materialList] = await Promise.all([
          getClimateZonesAction(),
          getWindowTypologiesAction(),
          fetchAllMaterialsAction(),
        ]);
        if (cancelled) return;

        setClimateZones(zones);
        const preferredTypologySet = new Set(
          PREFERRED_WINDOW_TYPOLOGY_NAMES.map((name) => normalizeName(name)),
        );
        const filteredTypologies = typologies.filter((typology) =>
          preferredTypologySet.has(normalizeName(typology.name)),
        );
        const sortedTypologies =
          filteredTypologies.length > 0
            ? filteredTypologies.sort(
                (a, b) =>
                  PREFERRED_WINDOW_TYPOLOGY_NAMES.findIndex(
                    (name) => normalizeName(name) === normalizeName(a.name),
                  ) -
                  PREFERRED_WINDOW_TYPOLOGY_NAMES.findIndex(
                    (name) => normalizeName(name) === normalizeName(b.name),
                  ),
              )
            : typologies;
        const phTripleWood = sortedTypologies.find(
          (typology) =>
            normalizeName(typology.name) ===
            normalizeName("PH-Certified Triple Wood"),
        );
        setWindowTypologies(sortedTypologies);
        setMaterials(materialList);
        setWallLayers((prev) =>
          prev.map((layer) => {
            const match = materialList.find((m) => m.id === layer.materialId);
            return match ? { ...layer, name: match.name } : layer;
          }),
        );
        setInputs((prev) => {
          const next: DashboardInputs = {
            ...prev,
            climateZoneId: zones.some((zone) => zone.id === prev.climateZoneId)
              ? prev.climateZoneId
              : (zones[0]?.id ?? prev.climateZoneId),
            windowTypologyId: phTripleWood
              ? phTripleWood.id
              : sortedTypologies.some(
              (typology) => typology.id === prev.windowTypologyId,
              )
                ? prev.windowTypologyId
                : (sortedTypologies[0]?.id ?? prev.windowTypologyId),
          };
          setErrors(validateInputs(next, zones, sortedTypologies));
          return next;
        });
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Failed to load simulation options.",
          );
        }
      }
    }

    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasValidationErrors = Object.keys(errors).length > 0;
  const chartData = results?.chartData ?? PROFILE_DATA;
  const monthlyData = results?.monthlyData ?? PLACEHOLDER_MONTHLY_DATA;
  const dewPointReference =
    results?.chartData[0]?.dewPoint ?? PROFILE_DATA[0]?.dewPoint ?? 9.3;

  function kpiDiagnostics(
    kpis: SimulationKpis,
    key: Parameters<typeof resolveKpiDiagnosticLines>[1],
    serverReport: string[] | undefined,
  ): string[] {
    return resolveKpiDiagnosticLines(kpis, key, serverReport);
  }

  const profileLayerLegend = wallLayers.map((layer) => {
    const swatch = materialSwatchStyle(layer.name);
    return { name: layer.name, ...swatch };
  });

  function updateWallLayer(
    layerId: number,
    patch: Partial<Pick<WallLayerState, "materialId" | "name" | "thickness_mm">>,
  ) {
    setWallLayers((prev) =>
      prev.map((layer) => (layer.id === layerId ? { ...layer, ...patch } : layer)),
    );
  }

  function removeWallLayer(layerId: number) {
    setWallLayers((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((layer) => layer.id !== layerId);
    });
  }

  function addWallLayer() {
    const first = materials[0];
    if (!first) return;
    setWallLayers((prev) => [
      ...prev,
      {
        id: nextLayerId,
        materialId: first.id,
        name: first.name,
        thickness_mm: 50,
      },
    ]);
    setNextLayerId((id) => id + 1);
  }

  function updateInputs(patch: Partial<DashboardInputs>) {
    setInputs((prev) => {
      const next = { ...prev, ...patch };
      setErrors(validateInputs(next, climateZones, windowTypologies));
      return next;
    });
  }

  function handleIfcModelParsed(data: IfcExtractedData) {
    const patch: Partial<DashboardInputs> = {};
    if (data.treatedFloorAreaM2 > 0) {
      patch.treatedFloorAreaM2 = Math.round(data.treatedFloorAreaM2 * 100) / 100;
    }
    if (data.interiorVolumeM3 > 0) {
      patch.interiorVolumeM3 = Math.round(data.interiorVolumeM3 * 100) / 100;
    }
    if (data.windowAreaM2 >= 0) {
      patch.windowAreaM2 = Math.round(data.windowAreaM2 * 100) / 100;
    }
    if (data.dominantWindowOrientationDeg != null) {
      patch.orientationDeg = data.dominantWindowOrientationDeg;
    }
    if (Object.keys(patch).length > 0) {
      updateInputs(patch);
    }

    if (data.wallLayers.length > 0) {
      setWallLayers(
        data.wallLayers.map((layer, index) => ({
          id: index + 1,
          materialId: layer.materialId,
          name: layer.name,
          thickness_mm: layer.thickness_mm,
        })),
      );
      setNextLayerId(data.wallLayers.length + 1);
    }

    if (data.needsManualVerification) {
      setIfcImportIsWarning(true);
      setIfcImportNotice(
        `IFC import completed with unmatched materials (${data.unmatchedMaterials.join(", ")}). Default DB materials were kept — please verify wall layers manually.`,
      );
      return;
    }

    setIfcImportIsWarning(false);
    const tfaLabel =
      data.treatedFloorAreaM2 > 0
        ? `${data.treatedFloorAreaM2.toFixed(1)} m² TFA`
        : "geometry loaded";
    setIfcImportNotice(
      `IFC import applied: ${tfaLabel}, ${data.interiorVolumeM3.toFixed(1)} m³ volume, ${data.windowAreaM2.toFixed(1)} m² window area${
        data.dominantWindowOrientationDeg != null
          ? `, ${data.dominantWindowOrientationDeg}° dominant window orientation`
          : ""
      }${
        data.wallLayers.length > 0 ? `, ${data.wallLayers.length} wall layer(s)` : ""
      }.`,
    );
  }

  async function handleRunSimulation() {
    const nextErrors = validateInputs(inputs, climateZones, windowTypologies);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSimulating(true);
    setError(null);
    try {
      const simulationResult = await runSimulationAction({
        climateZoneId: inputs.climateZoneId,
        selectedMonthIndex: inputs.selectedMonthIndex,
        treatedFloorAreaM2: inputs.treatedFloorAreaM2,
        interiorVolumeM3: inputs.interiorVolumeM3,
        orientationDeg: inputs.orientationDeg,
        ventilationAch: inputs.ach,
        hrvEfficiency: inputs.hrvEfficiencyPercent / 100,
        indoorRhPct: inputs.indoorRhPercent,
        windowTypologyId: inputs.windowTypologyId,
        windowAreaM2: inputs.windowAreaM2,
        wallLayers: wallLayers.map(({ materialId, thickness_mm, name }) => ({
          materialId,
          thickness_mm,
          name,
        })),
      });
      setResults(simulationResult);
    } catch (simulationError) {
      setResults(null);
      setError(
        simulationError instanceof Error
          ? simulationError.message
          : "Simulation failed.",
      );
    } finally {
      setIsSimulating(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-slate-700 bg-slate-900/80 px-6 py-3 backdrop-blur-sm">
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
      <main className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-4 p-4 lg:grid-cols-[320px_1fr_280px]">
        {/* ── LEFT: Inputs ────────────────────────────────── */}
        <div
          className={`flex flex-col gap-4${isSimulating ? " opacity-75" : ""}`}
        >
          {error && (
            <p className="text-xs text-red-400 bg-red-950/40 border border-red-800 rounded-md px-3 py-2">
              {error}
            </p>
          )}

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
                disabled={isSimulating || climateZones.length === 0}
              >
                <option value={-1} disabled>
                  Select climate zone…
                </option>
                {climateZones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {getClimateLabel(zone.name)}
                  </option>
                ))}
              </select>
            </InputRow>
            <InputRow
              label="Simulation Month"
              error={errors.selectedMonthIndex}
            >
              <select
                className={selectClass(isSimulating, !!errors.selectedMonthIndex)}
                value={inputs.selectedMonthIndex}
                onChange={(e) =>
                  updateInputs({ selectedMonthIndex: Number(e.target.value) })
                }
                disabled={isSimulating}
              >
                {MONTH_NAMES.map((month, index) => (
                  <option key={month} value={index}>
                    {month}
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
              {wallLayers.map((layer) => (
                <WallLayerEditorRow
                  key={layer.id}
                  layer={layer}
                  materials={materials}
                  disabled={isSimulating}
                  onMaterialChange={(materialId, name) => {
                    updateWallLayer(layer.id, {
                      materialId,
                      name,
                    });
                  }}
                  onThicknessChange={(thickness_mm) =>
                    updateWallLayer(layer.id, { thickness_mm })
                  }
                  onRemove={() => removeWallLayer(layer.id)}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={addWallLayer}
              disabled={isSimulating || materials.length === 0}
              className="mt-2 w-full rounded-md border border-dashed border-slate-600 py-1.5 text-xs text-slate-500 hover:border-slate-400 hover:text-slate-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-slate-600 disabled:hover:text-slate-500"
            >
              + Add Layer
            </button>
          </Card>

          <Card title="Windows & Ventilation">
            <InputRow label="Window Typology" error={errors.windowTypologyId}>
              <select
                className={selectClass(
                  isSimulating || windowTypologies.length === 0,
                  !!errors.windowTypologyId,
                )}
                value={inputs.windowTypologyId}
                onChange={(e) =>
                  updateInputs({ windowTypologyId: Number(e.target.value) })
                }
                disabled={isSimulating || windowTypologies.length === 0}
              >
                {windowTypologies.map((typology) => (
                  <option key={typology.id} value={typology.id}>
                    {typology.name}
                  </option>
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
        <div className="relative flex min-h-0 min-w-0 flex-col gap-4">
          {isSimulating && (
            <SimulationOverlay label="Running simulation…" />
          )}

          <IfcViewer
            materials={materials}
            onModelParsed={handleIfcModelParsed}
            disabled={isSimulating}
            treatedFloorAreaM2={inputs.treatedFloorAreaM2}
            interiorVolumeM3={inputs.interiorVolumeM3}
            windowAreaM2={inputs.windowAreaM2}
          />

          {ifcImportNotice && (
            <p
              className={`text-xs rounded-md px-3 py-2 border ${
                ifcImportIsWarning
                  ? "text-amber-300 bg-amber-950/40 border-amber-800"
                  : "text-emerald-300 bg-emerald-950/40 border-emerald-800"
              }`}
            >
              {ifcImportNotice}
            </p>
          )}

          <Card title="Temperature & Vapor Profile" className="min-w-0">
            <p className="text-xs text-slate-500 mb-3">
              Equidistant interface plotting on X-axis; tooltip preserves exact
              depth/resistance values from the solver with EN ISO 13788 Glaser
              vapor pressures.
            </p>
            <div className="min-h-[360px] min-w-0 w-full touch-pan-y">
            <ResponsiveContainer width="100%" height={360} debounce={50}>
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 20, left: 0, bottom: 28 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
                <XAxis
                  type="category"
                  dataKey="nodeIndex"
                  stroke="#64748b"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  tickFormatter={(value) => {
                    const node = chartData.find((point) => point.nodeIndex === Number(value));
                    return node?.interfaceName ?? String(value);
                  }}
                  label={{
                    value: "Wall Interfaces (equidistant)",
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
                  y={dewPointReference}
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
              {profileLayerLegend.map(({ name, className, style }, index) => (
                <div key={`${name}-${index}`} className="flex items-center gap-1.5 text-xs text-slate-400">
                  <div
                    className={`h-3 w-3 shrink-0 rounded-sm ${className ?? ""}`}
                    style={style}
                  />
                  <span>{name}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Annual Energy Balance — Monthly Breakdown">
            <p className="text-xs text-slate-500 mb-2">
              ISO 13790 monthly method — heating and cooling demand (kWh/m²) per month.
              {results ? " Live simulation results." : " Placeholder data shown."}
            </p>
            <div className="min-h-[220px] min-w-0 w-full touch-pan-y">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={monthlyData}
                  margin={{ top: 8, right: 20, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
                  <XAxis
                    dataKey="month"
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                  />
                  <YAxis
                    stroke="#64748b"
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                  />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Bar dataKey="heating" fill="#ef4444" name="Heating" />
                  <Bar dataKey="cooling" fill="#3b82f6" name="Cooling" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* ── RIGHT: KPIs & Results ───────────────────────── */}
        <div className="relative flex min-h-0 flex-col gap-3">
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
          ) : results ? (
            <>
              <KpiCard
                icon={<Thermometer size={13} />}
                label="Annual Heating"
                value={results.kpis.annualHeatingKwhPerM2a.toFixed(2)}
                unit="kWh/m²a"
                target="≤ 15 kWh/m²a"
                status={results.kpis.heatingStatus}
                reason={results.kpis.heatingReason}
                detailedReport={kpiDiagnostics(
                  results.kpis,
                  "heating",
                  results.kpis.heatingDetailedReport,
                )}
                suggestions={results.kpis.heatingSuggestions}
              />
              <KpiCard
                icon={<Sun size={13} />}
                label="Annual Cooling"
                value={results.kpis.annualCoolingKwhPerM2a.toFixed(2)}
                unit="kWh/m²a"
                target="≤ 15 kWh/m²a"
                status={results.kpis.coolingStatus}
                reason={results.kpis.coolingReason}
                detailedReport={kpiDiagnostics(
                  results.kpis,
                  "cooling",
                  results.kpis.coolingDetailedReport,
                )}
                suggestions={results.kpis.coolingSuggestions}
              />
              <KpiCard
                icon={<Droplets size={13} />}
                label="Condensation Risk"
                value={results.kpis.winterHygieneLabel}
                unit=""
                status={results.kpis.winterHygieneStatus}
                valueSize="compact"
                reason={results.kpis.hygieneReason}
                detailedReport={kpiDiagnostics(
                  results.kpis,
                  "hygiene",
                  results.kpis.hygieneDetailedReport,
                )}
                suggestions={results.kpis.hygieneSuggestions}
              />
              <KpiCard
                icon={<Sun size={13} />}
                label="Summer Health Status"
                value={results.kpis.summerHealthLabel}
                unit=""
                status={results.kpis.summerHealthStatus}
                valueSize="compact"
                reason={results.kpis.summerReason}
                detailedReport={kpiDiagnostics(
                  results.kpis,
                  "summer",
                  results.kpis.summerDetailedReport,
                )}
                suggestions={results.kpis.summerSuggestions}
              />
              <KpiCard
                icon={<Wind size={13} />}
                label="Effective U-Value"
                value={
                  results.kpis.effectiveUValue != null
                    ? results.kpis.effectiveUValue.toFixed(2)
                    : "—"
                }
                unit="W/m²K"
                target="Ū < 0.15"
                status={results.kpis.uValueStatus}
                reason={results.kpis.uValueReason}
                detailedReport={kpiDiagnostics(
                  results.kpis,
                  "uValue",
                  results.kpis.uValueDetailedReport,
                )}
              />
            </>
          ) : (
            <>
              <KpiCard
                icon={<Thermometer size={13} />}
                label="Annual Heating"
                value="—"
                unit="kWh/m²a"
                target="≤ 15 kWh/m²a"
                status="neutral"
              />
              <KpiCard
                icon={<Sun size={13} />}
                label="Annual Cooling"
                value="—"
                unit="kWh/m²a"
                target="≤ 15 kWh/m²a"
                status="neutral"
              />
              <KpiCard
                icon={<Droplets size={13} />}
                label="Condensation Risk"
                value="Run simulation"
                unit=""
                status="neutral"
                valueSize="compact"
              />
              <KpiCard
                icon={<Sun size={13} />}
                label="Summer Health Status"
                value="Run simulation"
                unit=""
                status="neutral"
                valueSize="compact"
              />
              <KpiCard
                icon={<Wind size={13} />}
                label="Effective U-Value"
                value="—"
                unit="W/m²K"
                target="Ū < 0.15"
                status="neutral"
              />
            </>
          )}

          <div
            className={`mt-1 border-t border-slate-700 pt-3${isSimulating ? " opacity-40 pointer-events-none" : ""}`}
          >
            <Card title="Compliance Summary">
              <div className="space-y-2 text-sm">
                {(results
                  ? [
                      {
                        label: "RT within 10–12 band",
                        pass: results.compliance.rtWithinBand,
                      },
                      {
                        label: "Inner surface > 17°C",
                        pass: results.compliance.innerSurfaceComfort,
                      },
                      {
                        label: "No interstitial condensation",
                        pass: results.compliance.noCondensation,
                      },
                      {
                        label: "Thermal lag ≥ 10 h",
                        pass: results.compliance.thermalLagCompliant,
                      },
                      {
                        label: "Heating ≤ 15 kWh/m²a",
                        pass: results.compliance.heatingCompliant,
                      },
                      {
                        label: "Cooling ≤ 15 kWh/m²a",
                        pass: results.compliance.coolingCompliant,
                      },
                    ]
                  : [
                      { label: "RT within 10–12 band", pass: null },
                      { label: "Inner surface > 17°C", pass: null },
                      { label: "No interstitial condensation", pass: null },
                      { label: "Thermal lag ≥ 10 h", pass: null },
                      { label: "Heating ≤ 15 kWh/m²a", pass: null },
                      { label: "Cooling ≤ 15 kWh/m²a", pass: null },
                    ]
                ).map(({ label, pass }) => (
                  <div key={label} className="flex items-center gap-2">
                    {pass == null ? (
                      <AlertTriangle
                        size={14}
                        className="text-slate-500 shrink-0"
                      />
                    ) : pass ? (
                      <CheckCircle2
                        size={14}
                        className="text-emerald-400 shrink-0"
                      />
                    ) : (
                      <XCircle size={14} className="text-red-400 shrink-0" />
                    )}
                    <span
                      className={
                        pass == null
                          ? "text-slate-500"
                          : pass
                            ? "text-slate-300"
                            : "text-red-300"
                      }
                    >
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
              ) : results ? (
                results.kpis.thermalMassJPerM2K.toFixed(2)
              ) : (
                "—"
              )}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              J/m²·K — Interior mass
            </div>
            <div className="mt-2 text-sm text-slate-300">
              Thermal Lag:{" "}
              <span className="font-semibold text-amber-400">
                {results ? `${results.kpis.thermalLagHours.toFixed(2)} h` : "—"}
              </span>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
