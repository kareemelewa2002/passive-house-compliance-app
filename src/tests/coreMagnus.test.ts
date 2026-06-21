import {
  interfaceTemperaturesFromSeries,
  resistanceSeriesFromLayers,
} from "../physics/core";
import { TEMPERATURE_PROFILE_TOLERANCE_C } from "../physics/constants";
import {
  saturationVaporPressurePa,
  saturationVaporPressureProfile,
  dewPointC,
} from "../physics/magnus";
import { MAGNUS_BASE_PA } from "../physics/constants";

describe("interfaceTemperaturesFromSeries closure", () => {
  const rows = [
    {
      order_index: 0,
      thickness_m: 0.015,
      lambda_w_mk: 0.5,
      density_kg_m3: 1300,
      specific_heat_j_kgk: 840,
      material_name: "Plaster",
      vapor_diffusion_resistance_mu: 10,
    },
    {
      order_index: 1,
      thickness_m: 0.24,
      lambda_w_mk: 1.2,
      density_kg_m3: 1900,
      specific_heat_j_kgk: 840,
      material_name: "Brick",
      vapor_diffusion_resistance_mu: 10,
    },
    {
      order_index: 2,
      thickness_m: 0.3,
      lambda_w_mk: 0.04,
      density_kg_m3: 30,
      specific_heat_j_kgk: 840,
      material_name: "Insulation",
      vapor_diffusion_resistance_mu: 1,
    },
  ];

  it("returns n+3 nodes for n material layers", () => {
    const resistances = resistanceSeriesFromLayers(rows);
    expect(resistances.length).toBe(rows.length + 2);

    const rt = resistances.reduce((sum, r) => sum + r, 0);

    const tin = 20;
    const tout = -10;
    const profile = interfaceTemperaturesFromSeries(resistances, rt, tin, tout);

    expect(profile.length).toBe(rows.length + 3);
    expect(profile[0]).toBeCloseTo(tin, 6);
    expect(profile[profile.length - 1]).toBeCloseTo(tout, 6);
    expect(Math.abs(profile[profile.length - 1]! - tout)).toBeLessThanOrEqual(
      TEMPERATURE_PROFILE_TOLERANCE_C,
    );
  });

  it("throws when R_T does not match the resistance series sum", () => {
    const resistances = resistanceSeriesFromLayers(rows);
    expect(() =>
      interfaceTemperaturesFromSeries(resistances, resistances[0]!, 20, -10),
    ).toThrow(/closure failed/i);
  });
});

describe("magnus.ts centralized moisture core", () => {
  it("thesis Magnus: e_s(0°C) ≈ 610.94 Pa", () => {
    expect(saturationVaporPressurePa(0, "thesis")).toBeCloseTo(MAGNUS_BASE_PA, 1);
  });

  it("maps a temperature profile to a saturation pressure vector", () => {
    const temps = [20, 15, 10, 5, 0];
    const es = saturationVaporPressureProfile(temps, "thesis");
    expect(es).toHaveLength(temps.length);
    expect(es[0]).toBeGreaterThan(es[es.length - 1]!);
  });

  it("dew point inversion matches hygrothermal wrapper expectations", () => {
    expect(dewPointC(20, 50, "thesis")).toBeCloseTo(9.3, 1);
  });
});
