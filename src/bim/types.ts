/**
 * Data Transfer Object for a project extracted from an IFC file.
 * Maps to the `projects` table columns.
 */
export interface ProjectDTO {
  name: string;
  description: string | null;
  /** Extracted from IfcBuilding.Name or IfcProject.Name */
  ifcGlobalId: string | null;
  /** Extracted from IfcQuantityArea on IfcBuilding, or null if not found */
  treatedFloorAreaM2: number | null;
  /** Extracted from IfcSpace volumes if available, or null */
  interiorVolumeM3: number | null;
}

/**
 * Opaque or transparent classification of a construction part.
 */
export type PartTransparency = "opaque" | "transparent";

/**
 * Data Transfer Object for a construction part extracted from an IFC file.
 * Maps to the `construction_parts` table columns.
 * window_typology_id is left null — requires manual UI mapping after import.
 */
export interface PartDTO {
  name: string;
  ifcGlobalId: string;
  ifcClass: string;
  surfaceAreaM2: number;
  /**
   * Orientation in degrees (0=North, 90=East, 180=South, 270=West).
   * Set to null and flagged when geometry extraction was not possible.
   */
  orientationDeg: number | null;
  /** True when orientationDeg could not be determined from IFC placement. */
  orientationRequiresReview: boolean;
  transparency: PartTransparency;
  /**
   * For transparent parts (windows): null until the user maps a typology.
   * For opaque parts: always null (uses layer stack instead).
   */
  windowTypologyId: null;
}

/** Unified result returned by the top-level parseIfcBuffer function. */
export interface IfcImportResult {
  project: ProjectDTO;
  parts: PartDTO[];
  /** Number of IFC entities that were skipped due to missing required data. */
  skippedEntityCount: number;
  /** Human-readable warnings generated during extraction. */
  warnings: string[];
}
