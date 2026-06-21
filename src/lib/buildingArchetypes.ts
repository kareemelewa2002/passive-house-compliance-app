export type ExplicitWallLayer = {
  materialId: number;
  thickness_mm: number;
};

export type BuildingArchetypeInputs = {
  tfa: number;
  volume: number;
  windowArea: number;
  primaryInsulationId: number;
  primaryStructureId: number;
  windowTypeId: number;
  structureThicknessMm: number;
  insulationThicknessMm: number;
  ach?: number;
  hrvEfficiencyPercent?: number;
  shadingFactor?: number;
  /** Blower door airtightness at 50 Pa (air changes per hour). */
  ach50?: number;
  /** MVHR (Mechanical Ventilation with Heat Recovery) efficiency (0–1). */
  mvhrEfficiency?: number;
  /**
   * When set, `applyArchetype()` uses these layers verbatim (indoor → outdoor)
   * instead of calling `wallLayersFromArchetype()`.
   */
  explicitWallLayers?: ExplicitWallLayer[];
};

export type BuildingArchetype = {
  id: string;
  name: string;
  description: string;
  inputs: BuildingArchetypeInputs;
};

/** Inner finish layer shared by all preset wall assemblies (Gypsum Plaster). */
const FINISH_LAYER = { materialId: 131, thickness_mm: 15 };

export const BUILDING_ARCHETYPES: BuildingArchetype[] = [
  {
    id: "winter-passivhaus",
    name: "Winter Passivhaus (Classic)",
    description: "Classic cold-climate PH. Ultra-low energy, massive insulation, designed to trap internal heat.",
    inputs: {
      tfa: 150,
      volume: 420,
      windowArea: 22.5,
      primaryInsulationId: 104,
      primaryStructureId: 111,
      windowTypeId: 5,
      structureThicknessMm: 200,
      insulationThicknessMm: 300,
      ach: 0.3,
      hrvEfficiencyPercent: 85,
      shadingFactor: 0,
      ach50: 0.6,
      mvhrEfficiency: 0.90,
    },
  },
  {
    id: "summer-passivhaus",
    name: "Summer Passivhaus (Adaptive)",
    description: "Hot-climate PH. Tuned to prevent summer overheating with high-mass insulation and low-e glass.",
    inputs: {
      tfa: 150,
      volume: 420,
      windowArea: 22.5,
      primaryInsulationId: 106,
      primaryStructureId: 111,
      windowTypeId: 4,
      structureThicknessMm: 350,
      insulationThicknessMm: 300,
      ach: 0.3,
      hrvEfficiencyPercent: 80,
      shadingFactor: 80,
      ach50: 0.6,
      mvhrEfficiency: 0.90,
      // 4-layer assembly: Gypsum Plaster | RC slab | Wood Fiber insulation | PE vapor barrier
      explicitWallLayers: [
        { materialId: 131, thickness_mm: 15 },   // Gypsum Plaster
        { materialId: 111, thickness_mm: 350 },  // Reinforced Concrete
        { materialId: 106, thickness_mm: 300 },  // Wood Fiber Board
        { materialId: 141, thickness_mm: 2 },    // PE Vapor Barrier Foil
      ],
    },
  },
  {
    id: "seventies-leaky",
    name: "1970s Unrenovated Brick",
    description: "High thermal mass but terrible U-values and single glazing. Highly prone to winter condensation.",
    inputs: {
      tfa: 120,
      volume: 300,
      windowArea: 15,
      primaryInsulationId: 151,
      primaryStructureId: 113,
      windowTypeId: 1,
      structureThicknessMm: 240,
      insulationThicknessMm: 25,
      ach: 1.2,
      hrvEfficiencyPercent: 0,
      shadingFactor: 0,
      ach50: 7.0,
      mvhrEfficiency: 0.0,
    },
  },
  {
    id: "glass-office",
    name: "Modern Glass Office",
    description: "High window-to-wall ratio. Prone to severe summer overheating and high cooling loads.",
    inputs: {
      tfa: 500,
      volume: 1750,
      windowArea: 350,
      primaryInsulationId: 101,
      primaryStructureId: 111,
      windowTypeId: 3,
      structureThicknessMm: 250,
      insulationThicknessMm: 120,
      ach: 0.8,
      hrvEfficiencyPercent: 70,
      shadingFactor: 0,
      ach50: 1.5,
      mvhrEfficiency: 0.70,
    },
  },
  {
    id: "timber-cabin",
    name: "Lightweight Timber Cabin",
    description: "Low thermal mass, highly responsive to temperature changes. Cools and heats rapidly.",
    inputs: {
      tfa: 60,
      volume: 150,
      windowArea: 10,
      primaryInsulationId: 106,
      primaryStructureId: 121,
      windowTypeId: 2,
      structureThicknessMm: 140,
      insulationThicknessMm: 200,
      ach: 0.5,
      hrvEfficiencyPercent: 75,
      shadingFactor: 0,
      ach50: 2.0,
      mvhrEfficiency: 0.0,
    },
  },
  {
    id: "mediterranean-villa",
    name: "Heavy Masonry Villa",
    description: "Thick walls buffer diurnal heat swings, keeping interiors stable in hot, dry climates.",
    inputs: {
      tfa: 250,
      volume: 800,
      windowArea: 30,
      primaryInsulationId: 112,
      primaryStructureId: 114,
      windowTypeId: 2,
      structureThicknessMm: 300,
      insulationThicknessMm: 80,
      ach: 0.6,
      hrvEfficiencyPercent: 60,
      shadingFactor: 0,
      ach50: 3.0,
      mvhrEfficiency: 0.30,
    },
  },
];

export type WallLayerFromArchetype = {
  id: number;
  materialId: number;
  name: string;
  thickness_mm: number;
};

export function wallLayersFromArchetype(
  inputs: BuildingArchetypeInputs,
  materialNameById: Map<number, string>,
): WallLayerFromArchetype[] {
  const resolveName = (materialId: number, fallback: string) =>
    materialNameById.get(materialId) ?? fallback;

  return [
    {
      id: 1,
      materialId: FINISH_LAYER.materialId,
      name: resolveName(FINISH_LAYER.materialId, "Gypsum Plaster"),
      thickness_mm: FINISH_LAYER.thickness_mm,
    },
    {
      id: 2,
      materialId: inputs.primaryStructureId,
      name: resolveName(inputs.primaryStructureId, "Structure"),
      thickness_mm: inputs.structureThicknessMm,
    },
    {
      id: 3,
      materialId: inputs.primaryInsulationId,
      name: resolveName(inputs.primaryInsulationId, "Insulation"),
      thickness_mm: inputs.insulationThicknessMm,
    },
  ];
}
