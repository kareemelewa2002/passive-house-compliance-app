export interface ViabilityMetrics {
  totalCostUsd: number;
  totalEmbodiedCarbonKgCo2e: number;
  breakdown: Array<{
    materialName: string;
    costUsd: number;
    carbonKgCo2e: number;
  }>;
}

export interface ViabilityMaterialEntry {
  materialId: number;
  name: string;
  costPerM3: number | null;
  carbonPerM3: number | null;
}

/**
 * Calculate estimated material cost and embodied carbon for a wall assembly.
 *
 * Volume per layer = (thicknessMm / 1000) × envelopeAreaM2
 * Cost    = volume × costPerM3
 * Carbon  = volume × embodiedCarbonPerM3  (negative = sequestration)
 */
export function calculateViabilityMetrics(
  wallLayers: Array<{ materialId: number; thicknessMm: number; name?: string }>,
  envelopeAreaM2: number,
  materialData: ViabilityMaterialEntry[]
): ViabilityMetrics {
  const byId = new Map<number, ViabilityMaterialEntry>(
    materialData.map((m) => [m.materialId, m])
  );

  let totalCostUsd = 0;
  let totalEmbodiedCarbonKgCo2e = 0;
  const breakdown: ViabilityMetrics["breakdown"] = [];

  for (const layer of wallLayers) {
    const entry = byId.get(layer.materialId);
    const volumeM3 = (layer.thicknessMm / 1000) * envelopeAreaM2;
    const costUsd =
      entry?.costPerM3 != null ? volumeM3 * entry.costPerM3 : 0;
    const carbonKgCo2e =
      entry?.carbonPerM3 != null ? volumeM3 * entry.carbonPerM3 : 0;

    totalCostUsd += costUsd;
    totalEmbodiedCarbonKgCo2e += carbonKgCo2e;
    breakdown.push({
      materialName:
        entry?.name ?? layer.name ?? `Material ${layer.materialId}`,
      costUsd,
      carbonKgCo2e,
    });
  }

  return { totalCostUsd, totalEmbodiedCarbonKgCo2e, breakdown };
}
