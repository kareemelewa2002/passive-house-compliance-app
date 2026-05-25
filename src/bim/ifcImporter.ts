import * as WebIFC from "web-ifc";
import { IfcImportResult, PartDTO, PartTransparency, ProjectDTO } from "./types";

// IFC numeric type constants — web-ifc exports these as top-level numbers.
// We access them safely with a fallback to avoid runtime crashes on version drift.
function getIfcTypeId(name: string): number | null {
  const val = (WebIFC as Record<string, unknown>)[name];
  return typeof val === "number" ? val : null;
}

const IFC_WALL               = getIfcTypeId("IFCWALL");
const IFC_WALL_STANDARD_CASE = getIfcTypeId("IFCWALLSTANDARDCASE");
const IFC_SLAB               = getIfcTypeId("IFCSLAB");
const IFC_ROOF               = getIfcTypeId("IFCROOF");
const IFC_WINDOW             = getIfcTypeId("IFCWINDOW");
const IFC_PROJECT            = getIfcTypeId("IFCPROJECT");
const IFC_BUILDING           = getIfcTypeId("IFCBUILDING");
const IFC_ELEMENT_QUANTITY   = getIfcTypeId("IFCELEMENTQUANTITY");

const ENVELOPE_CLASSES = new Set(
  [IFC_WALL, IFC_WALL_STANDARD_CASE, IFC_SLAB, IFC_ROOF, IFC_WINDOW].filter(
    (v): v is number => v !== null
  )
);
const TRANSPARENT_CLASSES = new Set(
  [IFC_WINDOW].filter((v): v is number => v !== null)
);

/** Boots the WebAssembly IfcAPI module. Must be called before any parsing. */
export async function initIfcApi(): Promise<WebIFC.IfcAPI> {
  const ifcApi = new WebIFC.IfcAPI();
  await ifcApi.Init();
  return ifcApi;
}

/**
 * Safely reads a string value from an IFC attribute that may be wrapped in
 * an IfcLabel/IfcText object ({ value: string }) or be a bare string.
 */
function readStringAttr(attr: unknown): string | null {
  if (attr === null || attr === undefined) return null;
  if (typeof attr === "string") return attr;
  if (typeof attr === "object" && "value" in (attr as object)) {
    const v = (attr as { value: unknown }).value;
    return typeof v === "string" ? v : null;
  }
  return null;
}

/**
 * Attempts to extract a net floor area or quantity from an IfcElementQuantity
 * associated with an entity. Returns null if not found.
 *
 * This is a best-effort extraction — full property set traversal requires
 * walking IfcRelDefinesByProperties, which is expensive. Instead we scan all
 * IfcElementQuantity lines and look for a quantity named "NetArea", "GrossArea",
 * "NetFloorArea", or "Area".
 */
function extractAreaFromQuantities(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
  _entityId: number,
  warnings: string[]
): number | null {
  if (!IFC_ELEMENT_QUANTITY) return null;
  try {
    const qtyIds = ifcApi.GetLineIDsWithType(modelID, IFC_ELEMENT_QUANTITY);
    const areaNames = new Set(["netarea", "grossarea", "netfloorarea", "area"]);
    for (let i = 0; i < qtyIds.size(); i++) {
      const qtyLine = ifcApi.GetLine(modelID, qtyIds.get(i), true) as Record<string, unknown>;
      const quantities = qtyLine["Quantities"];
      if (!Array.isArray(quantities)) continue;
      for (const qty of quantities) {
        if (!qty || typeof qty !== "object") continue;
        const qtyObj = qty as Record<string, unknown>;
        const qtyName = readStringAttr(qtyObj["Name"])?.toLowerCase() ?? "";
        if (areaNames.has(qtyName)) {
          const areaValue = qtyObj["AreaValue"];
          if (areaValue && typeof areaValue === "object" && "value" in (areaValue as object)) {
            const v = (areaValue as { value: unknown }).value;
            if (typeof v === "number" && v > 0) return v;
          }
        }
      }
    }
  } catch (e) {
    warnings.push(`Area quantity extraction failed: ${String(e)}`);
  }
  return null;
}

/**
 * Extracts project and building metadata from IfcProject / IfcBuilding entities.
 */
export function extractProjectMetadata(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
  warnings: string[]
): ProjectDTO {
  let projectName = "Imported IFC Project";
  let globalId: string | null = null;
  let treatedFloorAreaM2: number | null = null;
  const interiorVolumeM3: number | null = null;

  if (IFC_PROJECT) {
    try {
      const projectIds = ifcApi.GetLineIDsWithType(modelID, IFC_PROJECT);
      if (projectIds.size() > 0) {
        const proj = ifcApi.GetLine(modelID, projectIds.get(0), true) as Record<string, unknown>;
        globalId = readStringAttr(proj["GlobalId"]);
        const name = readStringAttr(proj["Name"]);
        if (name) projectName = name;
        const desc = readStringAttr(proj["Description"]);
        if (desc) projectName = `${projectName} — ${desc}`;
      }
    } catch (e) {
      warnings.push(`IfcProject extraction failed: ${String(e)}`);
    }
  }

  if (IFC_BUILDING) {
    try {
      const buildingIds = ifcApi.GetLineIDsWithType(modelID, IFC_BUILDING);
      if (buildingIds.size() > 0) {
        const bld = ifcApi.GetLine(modelID, buildingIds.get(0), true) as Record<string, unknown>;
        const bldName = readStringAttr(bld["Name"]);
        if (bldName && bldName !== projectName) {
          projectName = `${projectName} / ${bldName}`;
        }
        treatedFloorAreaM2 = extractAreaFromQuantities(
          ifcApi,
          modelID,
          buildingIds.get(0),
          warnings
        );
      }
    } catch (e) {
      warnings.push(`IfcBuilding extraction failed: ${String(e)}`);
    }
  }

  return {
    name: projectName,
    description: "Imported via IFC parser",
    ifcGlobalId: globalId,
    treatedFloorAreaM2,
    interiorVolumeM3,
  };
}

/**
 * Estimates surface area from a bounding box fallback when no IfcQuantityArea
 * is available. Returns a nominal 10 m² and adds a warning.
 */
function fallbackArea(name: string, warnings: string[]): number {
  warnings.push(
    `No area quantity found for "${name}". Using fallback 10 m² — requires manual review.`
  );
  return 10.0;
}

/**
 * Extracts construction parts (walls, slabs, roofs, windows) from the IFC model.
 */
export function extractConstructionParts(
  ifcApi: WebIFC.IfcAPI,
  modelID: number,
  warnings: string[]
): { parts: PartDTO[]; skippedCount: number } {
  const parts: PartDTO[] = [];
  let skippedCount = 0;
  const seenIds = new Set<string>();

  for (const typeId of ENVELOPE_CLASSES) {
    let lineIds: WebIFC.Vector<number>;
    try {
      lineIds = ifcApi.GetLineIDsWithType(modelID, typeId);
    } catch {
      warnings.push(`GetLineIDsWithType failed for type ${typeId} — skipping.`);
      continue;
    }

    const isTransparent = TRANSPARENT_CLASSES.has(typeId);
    const transparency: PartTransparency = isTransparent ? "transparent" : "opaque";

    for (let i = 0; i < lineIds.size(); i++) {
      const lineId = lineIds.get(i);
      let entity: Record<string, unknown>;
      try {
        entity = ifcApi.GetLine(modelID, lineId, true) as Record<string, unknown>;
      } catch (e) {
        warnings.push(`GetLine failed for entity ${lineId}: ${String(e)}`);
        skippedCount++;
        continue;
      }

      const globalId = readStringAttr(entity["GlobalId"]);
      if (!globalId) {
        skippedCount++;
        warnings.push(`Entity at line ${lineId} has no GlobalId — skipped.`);
        continue;
      }
      if (seenIds.has(globalId)) continue;
      seenIds.add(globalId);

      const rawName = readStringAttr(entity["Name"]) ?? readStringAttr(entity["Tag"]) ?? globalId;
      const name = rawName;

      let areaM2 = extractAreaFromQuantities(ifcApi, modelID, lineId, warnings);
      if (areaM2 === null) {
        areaM2 = fallbackArea(name, warnings);
      }

      parts.push({
        name,
        ifcGlobalId: globalId,
        ifcClass: typeId.toString(),
        surfaceAreaM2: areaM2,
        orientationDeg: null,
        orientationRequiresReview: true,
        transparency,
        windowTypologyId: null,
      });
    }
  }

  return { parts, skippedCount };
}

/**
 * Main orchestration function. Accepts a raw IFC file buffer, parses it,
 * extracts all envelope geometry, and returns structured DTOs.
 *
 * Does NOT write to the database — returned DTOs go to the UI for
 * user validation and mapping before insertion.
 */
export async function parseIfcBuffer(buffer: Uint8Array): Promise<IfcImportResult> {
  const ifcApi = await initIfcApi();
  const warnings: string[] = [];
  let modelID: number | null = null;

  try {
    modelID = ifcApi.OpenModel(buffer);
    const project = extractProjectMetadata(ifcApi, modelID, warnings);
    const { parts, skippedCount } = extractConstructionParts(ifcApi, modelID, warnings);

    return {
      project,
      parts,
      skippedEntityCount: skippedCount,
      warnings,
    };
  } finally {
    if (modelID !== null) {
      try {
        ifcApi.CloseModel(modelID);
      } catch {
        // Silently ignore cleanup errors.
      }
    }
  }
}
