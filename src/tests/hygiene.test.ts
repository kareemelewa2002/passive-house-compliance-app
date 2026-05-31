import {
  glaserSaturationVaporPressure,
  runGlaserAnalysis,
} from "../physics/hygiene";
import { GLASER_MAGNUS_BASE_PA } from "../physics/constants";

describe("Glaser vapor diffusion analysis (EN ISO 13788)", () => {
  it("Glaser Magnus: saturation at 0°C ≈ 610.5 Pa", () => {
    expect(glaserSaturationVaporPressure(0)).toBeCloseTo(GLASER_MAGNUS_BASE_PA, 1);
  });

  it("PE vapor barrier on warm side reduces vapor pressure in cold zone", () => {
    const tin = 20;
    const tout = -10;
    const rh = 50;

    const layersWithoutPe = [
      { name: "Plaster", thickness_m: 0.015, mu: 10 },
      { name: "Insulation", thickness_m: 0.3, mu: 1 },
      { name: "Brick", thickness_m: 0.24, mu: 10 },
    ];
    const tempsWithoutPe = [20, 19.5, 19, 12, 2, -10];

    const layersWithPe = [
      { name: "Plaster", thickness_m: 0.015, mu: 10 },
      { name: "PE Vapor Barrier", thickness_m: 0.0002, mu: 100_000 },
      { name: "Insulation", thickness_m: 0.3, mu: 1 },
      { name: "Brick", thickness_m: 0.24, mu: 10 },
    ];
    const tempsWithPe = [20, 19.5, 19.4, 19, 12, 2, -10];

    const withoutPe = runGlaserAnalysis(
      layersWithoutPe,
      tempsWithoutPe,
      tin,
      tout,
      rh
    );
    const withPe = runGlaserAnalysis(layersWithPe, tempsWithPe, tin, tout, rh);

    const coldWithoutPe = withoutPe.nodes[3]!.vaporPressurePa;
    const coldWithPe = withPe.nodes[4]!.vaporPressurePa;

    expect(coldWithPe).toBeLessThan(coldWithoutPe);
    expect(withPe.totalSdM).toBeGreaterThan(withoutPe.totalSdM);
  });

  it("flags condensation when vapor pressure exceeds saturation", () => {
    const layers = [
      { name: "Plaster", thickness_m: 0.015, mu: 10 },
      { name: "Insulation", thickness_m: 0.25, mu: 1 },
      { name: "PE (cold side)", thickness_m: 0.0002, mu: 100_000 },
      { name: "Brick", thickness_m: 0.1, mu: 10 },
    ];
    const temperatures = [20, 19, 18, 10, 9.5, 5, -10];
    const result = runGlaserAnalysis(layers, temperatures, 20, -10, 60);

    expect(result.pInPa).toBeGreaterThan(result.pOutPa);
    expect(result.riskZones.length).toBeGreaterThan(0);
    expect(result.isHygieneSafe).toBe(false);
  });

  it("chart-aligned nodes carry monotonically increasing cumulativeThicknessMm", () => {
    const layers = [
      { name: "Plaster", thickness_m: 0.015, mu: 10 },
      { name: "Brick", thickness_m: 0.24, mu: 10 },
      { name: "Insulation", thickness_m: 0.3, mu: 1 },
    ];
    const temperatures = [20, 19, 18, 10, 0, -10];
    const result = runGlaserAnalysis(layers, temperatures, 20, -10, 50);

    for (let i = 1; i < result.nodes.length; i++) {
      expect(result.nodes[i]!.cumulativeThicknessMm).toBeGreaterThanOrEqual(
        result.nodes[i - 1]!.cumulativeThicknessMm
      );
    }
    expect(result.nodes[result.nodes.length - 1]!.cumulativeThicknessMm).toBeCloseTo(
      555,
      0
    );
  });
});
