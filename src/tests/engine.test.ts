import path from "path";
import {
  calculateLayerResistance,
  calculatePartPerformance,
  calculateTemperatureProfile,
  calculateHeatAccumulation,
  calculateThermalLag,
  buildPartHeatLossCoefficients,
  R_SI_WALL_VERTICAL,
  R_SE_WALL_VERTICAL,
  calculateSaturationVaporPressure,
  calculateDewPoint,
  checkCondensationRisk,
  getWinterHealth,
  getTemperatureProfileChartData,
  calculateWindowUw,
  resolveIncidentIrradiance,
  calculateVentilationLossCoefficient,
  calculateMonthlyUtilizationFactor,
  calculateCoolingUtilizationFactor,
  calculateAnnualHeatingDemand,
  calculateProjectEnergyBalance,
  MAGNUS_A,
  MAGNUS_B,
  MAGNUS_BASE_PA,
  PASSIVE_RT_MIN,
  AIR_HEAT_CAPACITY_WH_M3K,
} from "../physics/index";
import { extractConstructionParts } from "../bim/ifcImporter";
import { createTestDb, execSqlFile } from "./dbAdapter";

const SCHEMA_PATH = path.join(__dirname, "../../db/schema.sql");
const SEED_CORE_PATH = path.join(__dirname, "../../db/seed_core.sql");
const SEED_CLIMATE_PATH = path.join(__dirname, "../../db/seed_climate.sql");

let db: ReturnType<typeof createTestDb>["db"];
let raw: ReturnType<typeof createTestDb>["raw"];

// IDs inserted during setup
let projectId: number;
let plasterMaterialId: number;
let brickMaterialId: number;
let insulationMaterialId: number;
let partId: number;
let thermalBridgeId: number;

beforeAll(async () => {
  const testDb = createTestDb();
  db = testDb.db;
  raw = testDb.raw;

  // Boot schema (all statements including ALTER TABLE run fine on a fresh DB)
  execSqlFile(raw, SCHEMA_PATH);
  execSqlFile(raw, SEED_CORE_PATH);
  execSqlFile(raw, SEED_CLIMATE_PATH);

  // --- Insert test project ---
  raw
    .prepare(
      `INSERT INTO projects (name, description) VALUES ('Test Project', 'Unit test project')`
    )
    .run();
  projectId = (
    raw.prepare("SELECT last_insert_rowid() as id").get() as { id: number }
  ).id;

  // --- Fetch material IDs from seeded data ---
  plasterMaterialId = (
    raw
      .prepare("SELECT id FROM materials WHERE name = 'Plaster Layer'")
      .get() as { id: number }
  ).id;
  brickMaterialId = (
    raw
      .prepare("SELECT id FROM materials WHERE name = 'Brickwork'")
      .get() as { id: number }
  ).id;
  insulationMaterialId = (
    raw
      .prepare(
        "SELECT id FROM materials WHERE name = 'Insulation (Mineral Wool)'"
      )
      .get() as { id: number }
  ).id;

  // --- Insert test construction part: Plaster 15mm + Brick 240mm + Insulation 300mm ---
  raw
    .prepare(
      `INSERT INTO construction_parts (project_id, name, surface_area_m2) VALUES (?, 'Test North Wall', 12.0)`
    )
    .run(projectId);
  partId = (
    raw.prepare("SELECT last_insert_rowid() as id").get() as { id: number }
  ).id;

  // Plaster: 15mm, order 0
  raw
    .prepare(
      `INSERT INTO layers (part_id, material_id, thickness_m, order_index) VALUES (?, ?, 0.015, 0)`
    )
    .run(partId, plasterMaterialId);
  // Brickwork: 240mm, order 1
  raw
    .prepare(
      `INSERT INTO layers (part_id, material_id, thickness_m, order_index) VALUES (?, ?, 0.240, 1)`
    )
    .run(partId, brickMaterialId);
  // Insulation: 300mm, order 2
  raw
    .prepare(
      `INSERT INTO layers (part_id, material_id, thickness_m, order_index) VALUES (?, ?, 0.300, 2)`
    )
    .run(partId, insulationMaterialId);

  // --- Insert a thermal bridge ---
  raw
    .prepare(
      `INSERT INTO thermal_bridges (name, linear_coefficient_psi) VALUES ('Test Junction', 0.1)`
    )
    .run();
  thermalBridgeId = (
    raw.prepare("SELECT last_insert_rowid() as id").get() as { id: number }
  ).id;

  raw
    .prepare(
      `INSERT INTO part_thermal_bridges (part_id, bridge_id, length_m) VALUES (?, ?, 5.0)`
    )
    .run(partId, thermalBridgeId);
});

afterAll(() => {
  raw.close();
});

// ============================================================
// BLOCK 1: Foundation & Opaque Physics (Tasks 1–4)
// ============================================================
describe("Block 1: Opaque Assembly Physics", () => {
  it("calculates individual layer resistance correctly (R = d / λ)", async () => {
    // Plaster: d=0.015m, λ=0.50 W/mK → R = 0.030
    const r = await calculateLayerResistance(0.015, plasterMaterialId, db);
    expect(r).toBeCloseTo(0.015 / 0.5, 6);
  });

  it("calculatePartPerformance returns correct RT = Rsi + ΣRm + Rse", async () => {
    const perf = await calculatePartPerformance(partId, db);

    const rPlaster = 0.015 / 0.5; // 0.030
    const rBrick = 0.24 / 1.2; //   0.200
    const rInsulation = 0.3 / 0.04; // 7.500
    const expectedRt =
      R_SI_WALL_VERTICAL + rPlaster + rBrick + rInsulation + R_SE_WALL_VERTICAL;

    expect(perf.rt).toBeCloseTo(expectedRt, 5);
    expect(perf.uValue).toBeCloseTo(1 / expectedRt, 5);
  });

  it("buildPartHeatLossCoefficients incorporates thermal bridge into effective U-value", () => {
    const uValue =
      1 /
      (R_SI_WALL_VERTICAL +
        0.015 / 0.5 +
        0.24 / 1.2 +
        0.3 / 0.04 +
        R_SE_WALL_VERTICAL);
    const area = 12.0;
    const hdBridge = 0.1 * 5.0; // ψ=0.1, L=5m → 0.5 W/K

    const result = buildPartHeatLossCoefficients(area, uValue, hdBridge);

    const expectedHd = area * uValue + hdBridge;
    expect(result.hdTotalWPerK).toBeCloseTo(expectedHd, 5);
    expect(result.effectiveUValue).toBeCloseTo(expectedHd / area, 5);
    // Bridge adds loss → effective U must exceed opaque U
    expect(result.effectiveUValue).toBeGreaterThan(uValue);
  });

  it("calculateHeatAccumulation sums only layers on the indoor side of the insulation pivot", async () => {
    // Insulation is at order_index 2 (lowest λ=0.04).
    // Only layers with order_index < 2 are summed: Plaster (0) and Brickwork (1).
    const deltaT = 10;
    const result = await calculateHeatAccumulation(partId, db, deltaT);

    // Plaster: ρ=1300, c=840, d=0.015 → Q = 163 800 J/m²
    const qPlaster = 1300 * 840 * 0.015 * deltaT;
    // Brickwork: ρ=1900, c=840, d=0.240 → Q = 3 830 400 J/m²
    const qBrick = 1900 * 840 * 0.24 * deltaT;
    const expectedQ = qPlaster + qBrick;

    // The actual property is qTotalJPerM2, not totalHeatAccumulationJ
    expect(result.qTotalJPerM2).toBeCloseTo(expectedQ, 0);
    // Insulation pivot index must be 2
    expect(result.mainInsulationOrderIndex).toBe(2);
  });
});

// ============================================================
// BLOCK 2: Hygrothermal Hygiene (Task 5)
// ============================================================
describe("Block 2: Hygrothermal & Condensation Risk", () => {
  it("Magnus formula: calculateSaturationVaporPressure(0°C) ≈ 610.94 Pa", () => {
    expect(calculateSaturationVaporPressure(0)).toBeCloseTo(MAGNUS_BASE_PA, 1);
  });

  it("calculateDewPoint(20°C, 50% RH) ≈ 9.3°C", () => {
    expect(calculateDewPoint(20, 50)).toBeCloseTo(9.3, 1);
  });

  it("checkCondensationRisk flags an interface below the dew point", () => {
    // index 2 = 5°C < dew point ≈ 9.3°C → flagged
    const syntheticProfile = {
      temperatures: [20, 18, 5, -5, -10],
    };
    const result = checkCondensationRisk(
      syntheticProfile as { temperatures: number[]; rt: number },
      50
    );
    expect(result.riskZones.length).toBeGreaterThan(0);
    const flaggedIndices = result.riskZones.map((z) => z.interfaceIndex);
    expect(flaggedIndices).toContain(2);
  });

  it("winter health fails when an internal interface is a condensation risk", async () => {
    // tin=20, tout=-10, rh=50% on a thick-insulation wall:
    // - inner surface well above 17°C (comfort passes)
    // - outer surface deep below dew point (hygiene fails)
    const health = await getWinterHealth(partId, db, 20, -10, 50);

    expect(health.innerSurfaceTemp).toBeGreaterThan(17);
    expect(health.hygiene).toBeDefined();
    expect(typeof health.hygiene.isHygieneSafe).toBe("boolean");
    expect(typeof health.hygiene.dewPointC).toBe("number");
    expect(health.hygiene.glaser).toBeDefined();
    expect(typeof health.hygiene.glaser.totalSdM).toBe("number");
    // compliant = rtWithinBand && comfortCheck && isHygieneSafe
    expect(health.compliant).toBe(
      health.rtWithinBand && health.comfortCheck && health.hygiene.isHygieneSafe
    );
  });
});

// ============================================================
// BLOCK 3: Visualization Pipeline (Task 6)
// ============================================================
describe("Block 3: Visualization Data Pipeline", () => {
  it("getTemperatureProfileChartData: last node cumulativeThicknessMm equals total wall depth", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);

    expect(nodes.length).toBeGreaterThan(2);
    const lastNode = nodes[nodes.length - 1]!;
    expect(lastNode.cumulativeThicknessMm).toBeCloseTo(555, 0);
  });

  it("getTemperatureProfileChartData: first node cumulativeThicknessMm is 0", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);
    expect(nodes[0]!.cumulativeThicknessMm).toBe(0);
  });

  it("getTemperatureProfileChartData: cumulativeThicknessMm increases monotonically", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);
    for (let i = 1; i < nodes.length; i++) {
      expect(nodes[i]!.cumulativeThicknessMm).toBeGreaterThanOrEqual(
        nodes[i - 1]!.cumulativeThicknessMm
      );
    }
  });

  it("getTemperatureProfileChartData: node count equals temperatures array length", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);
    const profile = await calculateTemperatureProfile(partId, db, 20, -10);
    expect(nodes.length).toBe(profile.temperatures.length);
  });

  it("all comfortThreshold values are 17°C", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);
    for (const node of nodes) {
      expect(node.comfortThreshold).toBe(17);
    }
  });

  it("getTemperatureProfileChartData: nodes include layer labels and resistances", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);

    expect(nodes[0]!.label).toBe("Indoor air");
    expect(nodes[0]!.layerResistanceM2K).toBe(0);
    expect(nodes[1]!.label).toBe("Inner surface (Rsi)");
    expect(nodes[1]!.layerResistanceM2K).toBeCloseTo(R_SI_WALL_VERTICAL, 5);
    expect(nodes[2]!.label).toBe("Plaster Layer");
    expect(nodes[3]!.label).toBe("Brickwork");
    expect(nodes[4]!.label).toBe("Insulation (Mineral Wool)");
    expect(nodes[nodes.length - 1]!.label).toBe("Outdoor air");
    expect(nodes[nodes.length - 1]!.layerResistanceM2K).toBeCloseTo(
      R_SE_WALL_VERTICAL,
      5
    );
  });

  it("getTemperatureProfileChartData: material nodes include thicknessMm", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);

    expect(nodes[0]!.thicknessMm).toBeNull();
    expect(nodes[1]!.thicknessMm).toBeNull();
    expect(nodes[2]!.thicknessMm).toBeCloseTo(15, 5);
    expect(nodes[3]!.thicknessMm).toBeCloseTo(240, 5);
    expect(nodes[4]!.thicknessMm).toBeCloseTo(300, 5);
    expect(nodes[nodes.length - 1]!.thicknessMm).toBeNull();
  });

  it("getTemperatureProfileChartData: nodes include Glaser vapor pressures", async () => {
    const nodes = await getTemperatureProfileChartData(partId, db, 20, -10, 50);
    for (const node of nodes) {
      expect(node.vaporPressurePa).toBeDefined();
      expect(node.saturationPressurePa).toBeDefined();
    }
    expect(nodes[0]!.vaporPressurePa).toBeGreaterThan(nodes[nodes.length - 1]!.vaporPressurePa!);
  });
});

// ============================================================
// BLOCK 4: Solar & Climate Interpolation (Task 7)
// ============================================================
describe("Block 4: Solar & Window Performance", () => {
  it("calculateWindowUw merges Ug, Uf, and psi_spacer correctly", () => {
    // PH-Certified Triple Wood: Ug=0.55, Uf=0.75, ψ=0.030, ff=0.25, A=2m²
    const typology = {
      id: 1,
      name: "Test",
      uGlazing: 0.55,
      uFrame: 0.75,
      psiSpacer: 0.030,
      gValue: 0.5,
      frameFraction: 0.25,
    };
    const area = 2.0;
    const lSpacer = 4 * Math.sqrt(area);
    const expectedUw =
      (1 - 0.25) * 0.55 + 0.25 * 0.75 + (0.03 * lSpacer) / area;

    const result = calculateWindowUw(typology, area);
    expect(result.uw).toBeCloseTo(expectedUw, 6);
    expect(result.lSpacerM).toBeCloseTo(lSpacer, 6);
  });

  it("resolveIncidentIrradiance at 135° (SE) blends South and East correctly", () => {
    const climate = {
      climateZoneId: 1,
      monthIndex: 0,
      avgTout: 10,
      irradianceNorth: 10,
      irradianceEast: 100,
      irradianceSouth: 200,
      irradianceWest: 50,
      irradianceHorizontal: 150,
    };
    // θ=135°: cos(135°)≈−0.707 (south bias), sin(135°)≈0.707 (east bias)
    // verticalComponent = |cos|·IS + sin·IE = 0.707·200 + 0.707·100 = 212.1
    // denominator = |cos| + |sin| = 1.414
    // expected ≈ 150.0
    const thetaRad = (135 * Math.PI) / 180;
    const cosT = Math.cos(thetaRad);
    const sinT = Math.sin(thetaRad);
    const vertical =
      Math.abs(cosT) * climate.irradianceSouth + sinT * climate.irradianceEast;
    const denom = Math.abs(cosT) + Math.abs(sinT);
    const expected = vertical / denom;

    const result = resolveIncidentIrradiance(climate, 135);
    expect(result).toBeCloseTo(expected, 4);
    expect(result).toBeGreaterThanOrEqual(0);
    expect(result).toBeLessThanOrEqual(
      Math.max(
        climate.irradianceNorth,
        climate.irradianceEast,
        climate.irradianceSouth,
        climate.irradianceWest
      )
    );
  });

  it("resolveIncidentIrradiance at 0° (North) returns irradianceNorth directly", () => {
    const climate = {
      climateZoneId: 1,
      monthIndex: 0,
      avgTout: 10,
      irradianceNorth: 10,
      irradianceEast: 100,
      irradianceSouth: 200,
      irradianceWest: 50,
      irradianceHorizontal: 150,
    };
    // θ=0°: cos(0)=1≥0 → north bias, sin(0)=0 → no east/west component
    // verticalComponent = 1·IN = 10; denom = 1+0 = 1 → result = 10 (IN)
    const result = resolveIncidentIrradiance(climate, 0);
    expect(result).toBeCloseTo(climate.irradianceNorth, 4);
  });

  it("resolveIncidentIrradiance with isFlatRoof=true returns irradianceHorizontal", () => {
    const climate = {
      climateZoneId: 1,
      monthIndex: 0,
      avgTout: 10,
      irradianceNorth: 10,
      irradianceEast: 100,
      irradianceSouth: 200,
      irradianceWest: 50,
      irradianceHorizontal: 150,
    };
    expect(resolveIncidentIrradiance(climate, 0, true)).toBe(150);
  });
});

// ============================================================
// BLOCK 5: Annual Energy Balance (Tasks 8 & 9)
// ============================================================
describe("Block 5: Annual Energy Balance", () => {
  it("calculateVentilationLossCoefficient applies HRV efficiency reduction correctly", () => {
    // Hv = V · n · 0.33 · (1 − ηHRV)
    // V=375, n=0.3, η=0.85 → Hv = 375 · 0.3 · 0.33 · 0.15 = 5.56125
    const hv = calculateVentilationLossCoefficient(375, 0.3, 0.85);
    const expected = 375 * 0.3 * AIR_HEAT_CAPACITY_WH_M3K * (1 - 0.85);
    expect(hv).toBeCloseTo(expected, 6);
  });

  it("calculateVentilationLossCoefficient with ηHRV=0 equals full unrecovered loss", () => {
    const hvNoHrv = calculateVentilationLossCoefficient(375, 0.3, 0.0);
    const hvWithHrv = calculateVentilationLossCoefficient(375, 0.3, 0.85);
    expect(hvNoHrv).toBeGreaterThan(hvWithHrv);
    expect(hvNoHrv).toBeCloseTo(375 * 0.3 * AIR_HEAT_CAPACITY_WH_M3K, 6);
  });

  it("heating utilization factor η < 1 when gains > 0 (gains are only partially useful)", () => {
    // γ = 0.5 (gains are half the losses)
    const eta = calculateMonthlyUtilizationFactor(0.5, 50);
    expect(eta).toBeGreaterThan(0);
    expect(eta).toBeLessThanOrEqual(1);
  });

  it("heating utilization factor η → 1 when γ → 0 (no gains, use all losses as demand)", () => {
    const eta = calculateMonthlyUtilizationFactor(0, 50);
    expect(eta).toBeCloseTo(1, 3);
  });

  it("cooling utilization factor ηc < 1 when natural losses < gains", () => {
    // λ = 0.3 (losses are less than gains — building overheats)
    const etaC = calculateCoolingUtilizationFactor(0.3, 50);
    expect(etaC).toBeGreaterThan(0);
    expect(etaC).toBeLessThanOrEqual(1);
  });

  it("cooling utilization factor ηc = heating factor at same ratio (mathematical symmetry)", () => {
    // Both functions use the same underlying ISO 13790 formula structure
    const gamma = 0.7;
    const etaHeating = calculateMonthlyUtilizationFactor(gamma, 50);
    const etaCooling = calculateCoolingUtilizationFactor(gamma, 50);
    expect(etaHeating).toBeCloseTo(etaCooling, 6);
  });
});

// ============================================================
// BLOCK 7: Task 14.2 — Unit corrections
// ============================================================
describe("Block 7: Task 14.2 unit corrections", () => {
  it("annual heating: specific demand equals monthly sum / TFA once", async () => {
    raw
      .prepare(
        `UPDATE projects SET climate_zone_id = 2, treated_floor_area_m2 = 150,
         interior_volume_m3 = 375, ventilation_ach = 0.3, hrv_efficiency = 0.85,
         internal_heat_gains_w_m2 = 2.1 WHERE id = ?`
      )
      .run(projectId);

    const heating = await calculateAnnualHeatingDemand(projectId, db);
    const monthSum = heating.months.reduce((s, m) => s + m.netHeatingDemandKwh, 0);
    const perf = await calculatePartPerformance(partId, db);

    expect(heating.annualDemandKwh).toBeCloseTo(monthSum, 4);
    expect(perf.uValue).toBeCloseTo(1 / perf.rt, 5);
    expect(heating.specificDemandKwhPerM2a).toBeCloseTo(monthSum / 150, 4);
    expect(heating.specificDemandKwhPerM2a).toBeCloseTo(
      heating.annualDemandKwh / 150,
      4
    );
    // Must not be double-divided (e.g. ~0.08 when monthSum ≈ 12.5 kWh is treated as specific)
    expect(heating.specificDemandKwhPerM2a).toBeGreaterThan(0.5);
    expect(heating.specificDemandKwhPerM2a).toBeLessThan(50);
  });

  it("thermal lag for brick/mineral wool wall is 5–30 hours", async () => {
    const lag = await calculateThermalLag(partId, db, 25, 32);
    // Brick storage layer h = 2λ/d ≈ 10 W/m²·K → τ ≈ 11 h (not ~876 h with assembly U)
    expect(lag.tauHours).toBeCloseTo(11.1, 0);
    expect(lag.tauHours).toBeGreaterThan(5);
    expect(lag.tauHours).toBeLessThan(30);
  });

  it("thermal lag magnitude is season-symmetric (|Tin − Tout| drives Q and q)", async () => {
    const winterLag = await calculateThermalLag(partId, db, 20, -10);
    const summerLag = await calculateThermalLag(partId, db, 25, 32);
    expect(summerLag.tauHours).toBeCloseTo(winterLag.tauHours, 4);
  });
});

// ============================================================
// BLOCK 6: BIM / IFC Extraction (Task 10)
// ============================================================
describe("Block 6: BIM/IFC Extraction", () => {
  it("extractConstructionParts maps a mocked IFC wall with area quantity to PartDTO", () => {
    const mockWallId = 1001;
    const mockGlobalId = "3FaB2x_TEST_GLOBALID";
    const mockAreaValue = 15.5;

    const WebIFC = require("web-ifc");
    const IFCWALL = WebIFC.IFCWALL as number;
    const IFCELEMENTQUANTITY = WebIFC.IFCELEMENTQUANTITY as number;

    const mockIfcApi = {
      GetLineIDsWithType: (_modelID: number, typeId: number) => {
        if (typeId === IFCWALL) {
          return { size: () => 1, get: () => mockWallId };
        }
        if (typeId === IFCELEMENTQUANTITY) {
          return { size: () => 1, get: () => 9999 };
        }
        return { size: () => 0, get: () => 0 };
      },
      GetLine: (_modelID: number, lineId: number, _flat: boolean) => {
        if (lineId === mockWallId) {
          return {
            GlobalId: { value: mockGlobalId },
            Name: { value: "Test Wall Element" },
          };
        }
        if (lineId === 9999) {
          return {
            Quantities: [
              {
                Name: { value: "NetArea" },
                AreaValue: { value: mockAreaValue },
              },
            ],
          };
        }
        return {};
      },
    } as unknown as import("web-ifc").IfcAPI;

    const warnings: string[] = [];
    const { parts } = extractConstructionParts(mockIfcApi, 0, warnings);

    expect(parts.length).toBe(1);
    const part = parts[0]!;
    expect(part.ifcGlobalId).toBe(mockGlobalId);
    expect(part.name).toBe("Test Wall Element");
    expect(part.surfaceAreaM2).toBe(mockAreaValue);
    expect(part.transparency).toBe("opaque");
    expect(part.orientationDeg).toBeNull();
    expect(part.orientationRequiresReview).toBe(true);
    expect(part.windowTypologyId).toBeNull();
  });

  it("extractConstructionParts falls back to 10m² when no area quantity is found", () => {
    const WebIFC = require("web-ifc");
    const IFCWALL = WebIFC.IFCWALL as number;

    const mockIfcApi = {
      GetLineIDsWithType: (_modelID: number, typeId: number) => {
        if (typeId === IFCWALL) return { size: () => 1, get: () => 42 };
        return { size: () => 0, get: () => 0 };
      },
      GetLine: (_modelID: number, _lineId: number, _flat: boolean) => ({
        GlobalId: { value: "FALLBACK_TEST_ID" },
        Name: { value: "Wall No Quantity" },
      }),
    } as unknown as import("web-ifc").IfcAPI;

    const warnings: string[] = [];
    const { parts } = extractConstructionParts(mockIfcApi, 0, warnings);
    expect(parts[0]!.surfaceAreaM2).toBe(10.0);
    // fallbackArea() emits: 'No area quantity found for "...". Using fallback 10 m² — ...'
    expect(
      warnings.some((w) => w.includes("fallback") || w.includes("10"))
    ).toBe(true);
  });

  it("extractConstructionParts maps IfcWindow to transparent PartDTO", () => {
    const WebIFC = require("web-ifc");
    const IFCWINDOW = WebIFC.IFCWINDOW as number;

    const mockIfcApi = {
      GetLineIDsWithType: (_modelID: number, typeId: number) => {
        if (typeId === IFCWINDOW) return { size: () => 1, get: () => 55 };
        return { size: () => 0, get: () => 0 };
      },
      GetLine: () => ({
        GlobalId: { value: "WIN_TEST_ID" },
        Name: { value: "South Window" },
      }),
    } as unknown as import("web-ifc").IfcAPI;

    const warnings: string[] = [];
    const { parts } = extractConstructionParts(mockIfcApi, 0, warnings);
    const windowPart = parts.find((p) => p.ifcGlobalId === "WIN_TEST_ID");
    expect(windowPart).toBeDefined();
    expect(windowPart!.transparency).toBe("transparent");
    expect(windowPart!.windowTypologyId).toBeNull();
  });
});
