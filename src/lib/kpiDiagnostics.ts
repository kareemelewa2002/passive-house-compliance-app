import type { SimulationKpis } from "../app/actions";

export type KpiDiagnosticKey =
  | "heating"
  | "cooling"
  | "hygiene"
  | "summer"
  | "uValue";

export function normalizeReportLines(report: unknown): string[] {
  if (!Array.isArray(report)) return [];
  return report.filter(
    (line): line is string => typeof line === "string" && line.length > 0,
  );
}

function fallbackKpiDiagnosticLines(
  kpis: SimulationKpis,
  key: KpiDiagnosticKey,
): string[] {
  switch (key) {
    case "heating":
      return [
        `Specific heating demand: ${kpis.annualHeatingKwhPerM2a.toFixed(2)} kWh/m²a (target ≤ 15).`,
        kpis.heatingReason,
        `Compliance: ${kpis.heatingStatus === "pass" ? "PASS" : "FAIL"}.`,
      ];
    case "cooling":
      return [
        `Specific cooling demand: ${kpis.annualCoolingKwhPerM2a.toFixed(2)} kWh/m²a (target ≤ 15).`,
        kpis.coolingReason,
        `Compliance: ${kpis.coolingStatus === "pass" ? "PASS" : "FAIL"}.`,
      ];
    case "hygiene":
      return [
        kpis.winterHygieneLabel,
        kpis.hygieneReason,
        `Compliance: ${kpis.winterHygieneStatus === "pass" ? "PASS" : "FAIL"}.`,
      ];
    case "summer":
      return [
        kpis.summerHealthLabel,
        kpis.summerReason,
        `Thermal mass: ${(kpis.thermalMassJPerM2K / 1_000_000).toFixed(2)} MJ/m²K.`,
        `Thermal lag: ${kpis.thermalLagHours.toFixed(2)} h.`,
        `Compliance: ${kpis.summerHealthStatus === "pass" ? "PASS" : "FAIL"}.`,
      ];
    case "uValue":
      return kpis.effectiveUValue != null
        ? [
            `Opaque wall U-value: ${kpis.effectiveUValue.toFixed(3)} W/m²K (target < 0.15).`,
            kpis.uValueReason,
            `Compliance: ${kpis.uValueStatus === "pass" ? "PASS" : kpis.uValueStatus === "fail" ? "FAIL" : "NEUTRAL"}.`,
          ]
        : [kpis.uValueReason, "Opaque wall U-value unavailable for this assembly."];
  }
}

/** Prefer server-built lines; fall back to KPI scalars when arrays are missing (e.g. stale dev bundle). */
export function resolveKpiDiagnosticLines(
  kpis: SimulationKpis,
  key: KpiDiagnosticKey,
  serverReport: string[] | undefined,
): string[] {
  const fromServer = normalizeReportLines(serverReport);
  if (fromServer.length > 0) return fromServer;
  return fallbackKpiDiagnosticLines(kpis, key);
}
