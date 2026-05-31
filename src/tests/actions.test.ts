import { runSimulationAction } from "../app/actions";

describe("runSimulationAction detailed reports", () => {
  it("returns non-empty *DetailedReport arrays on kpis", async () => {
    const result = await runSimulationAction({
      climateZoneId: 2,
      selectedMonthIndex: 0,
      treatedFloorAreaM2: 150,
      interiorVolumeM3: 375,
      orientationDeg: 180,
      ventilationAch: 0.3,
      hrvEfficiency: 0.85,
      indoorRhPct: 50,
      windowTypologyId: 1,
      windowAreaM2: 12,
      wallLayers: [
        { materialId: 131, thickness_mm: 15, name: "Gypsum Plaster" },
        { materialId: 113, thickness_mm: 240, name: "Solid Brick" },
        { materialId: 101, thickness_mm: 300, name: "Mineral Wool" },
      ],
    });

    expect(result.kpis.heatingDetailedReport.length).toBeGreaterThan(0);
    expect(result.kpis.coolingDetailedReport.length).toBeGreaterThan(0);
    expect(result.kpis.hygieneDetailedReport.length).toBeGreaterThan(0);
    expect(result.kpis.summerDetailedReport.length).toBeGreaterThan(0);
    expect(result.kpis.uValueDetailedReport.length).toBeGreaterThan(0);
    expect(result.kpis.summerReason.length).toBeGreaterThan(0);
  });

  it("rejects wall layers with unknown material ids before physics run", async () => {
    await expect(
      runSimulationAction({
        climateZoneId: 2,
        selectedMonthIndex: 0,
        treatedFloorAreaM2: 150,
        interiorVolumeM3: 375,
        orientationDeg: 180,
        ventilationAch: 0.3,
        hrvEfficiency: 0.85,
        indoorRhPct: 50,
        wallLayers: [
          { materialId: 99999, thickness_mm: 15, name: "Unknown Material" },
        ],
      })
    ).rejects.toThrow(
      "Material 'Unknown Material' not found in database. Please select a valid material."
    );
  });
});
