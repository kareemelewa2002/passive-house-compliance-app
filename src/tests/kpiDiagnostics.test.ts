import type { SimulationKpis } from "../app/actions";
import { resolveKpiDiagnosticLines } from "../lib/kpiDiagnostics";

const baseKpis: SimulationKpis = {
  annualHeatingKwhPerM2a: 12,
  annualCoolingKwhPerM2a: 8,
  effectiveUValue: 0.12,
  winterHygieneLabel: "PASS - No Condensation",
  summerHealthLabel: "PASS - Lag: 10.0h",
  thermalMassJPerM2K: 3_200_000,
  thermalLagHours: 10,
  heatingStatus: "pass",
  coolingStatus: "pass",
  uValueStatus: "pass",
  winterHygieneStatus: "pass",
  summerHealthStatus: "pass",
  heatingReason: "Pass: Heating demand remains within target.",
  coolingReason: "Pass: Cooling demand remains within target.",
  hygieneReason: "Pass: Lowest interface is 17.0°C.",
  summerReason: "Pass: Lag 10.0 h and interior mass meet summer comfort criteria.",
  uValueReason: "Pass: Effective U-value meets 0.15 W/m²K target.",
  heatingDetailedReport: [],
  coolingDetailedReport: [],
  hygieneDetailedReport: [],
  summerDetailedReport: [],
  uValueDetailedReport: [],
};

describe("resolveKpiDiagnosticLines", () => {
  it("uses server report when present", () => {
    const lines = resolveKpiDiagnosticLines(baseKpis, "heating", [
      "Server line 1",
      "Server line 2",
    ]);
    expect(lines).toEqual(["Server line 1", "Server line 2"]);
  });

  it("falls back to KPI scalars when server report is empty", () => {
    const lines = resolveKpiDiagnosticLines(baseKpis, "heating", []);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines[0]).toContain("12.00 kWh/m²a");
    expect(lines.some((line) => line.includes("Heating demand"))).toBe(true);
  });
});
