import {
  IFCSLAB,
  IFCSLABSTANDARDCASE,
  IFCSPACE,
  IFCWALL,
  IFCWALLSTANDARDCASE,
  IFCWINDOW,
} from "web-ifc";
import { matchIfcMaterialName } from "./ifcMaterialMatch";
import type {
  DbMaterialOption,
  ExtractedWallLayer,
  IfcExtractedData,
  WindowAreaByOrientation,
} from "./ifcTypes";

const DEFAULT_STOREY_HEIGHT_M = 2.5;

const AREA_PROPERTY_KEYS = [
  "GrossArea",
  "NetArea",
  "Area",
  "GrossFloorArea",
  "NetFloorArea",
] as const;

const VOLUME_PROPERTY_KEYS = ["NetVolume", "GrossVolume", "Volume"] as const;

export type IfcManagerLike = {
  getAllItemsOfType(modelID: number, type: number, verbose: boolean): Promise<unknown[]>;
  getItemProperties(modelID: number, id: number, recursive?: boolean): Promise<unknown>;
  getPropertySets(modelID: number, id: number, recursive?: boolean): Promise<unknown[]>;
  getMaterialsProperties(modelID: number, id: number, recursive?: boolean): Promise<unknown[]>;
  /** Runtime may expose GetFlatTransformation on web-ifc API instances. */
  ifcAPI?: unknown;
};

type RawIfcLayer = {
  ifcMaterialName: string;
  thickness_mm: number;
};

export type IfcDirectionSense = "POSITIVE" | "NEGATIVE";

export type LayerOrientationContext = {
  /** Unit vector along the IFC layer-stack positive direction in model space. */
  layerStackUnit: { x: number; y: number; z: number } | null;
  /** Unit vector from the wall toward the interior reference (room centroid). */
  toInteriorUnit: { x: number; y: number; z: number } | null;
  directionSense: IfcDirectionSense | null;
};

function readDirectionSense(value: unknown): IfcDirectionSense | null {
  const raw =
    readString(value) ??
    (value && typeof value === "object"
      ? readString((value as Record<string, unknown>).value)
      : null);
  if (!raw) {
    return null;
  }
  const normalized = raw.toUpperCase();
  if (normalized.includes("NEGATIVE")) {
    return "NEGATIVE";
  }
  if (normalized.includes("POSITIVE")) {
    return "POSITIVE";
  }
  return null;
}

/**
 * Order IFC material layers indoor → outdoor for the physics core (ASC simulation index).
 * Reverses the raw IFC list when geometry indicates exterior-first stacking.
 */
export function orderWallLayersIndoorToOutdoor<T extends RawIfcLayer>(
  layers: T[],
  context: LayerOrientationContext,
): T[] {
  if (layers.length <= 1) {
    return [...layers];
  }

  const interiorFirst = inferInteriorFirstLayerOrder(context);
  if (interiorFirst === null) {
    return [...layers];
  }

  return interiorFirst ? [...layers] : [...layers].reverse();
}

function inferInteriorFirstLayerOrder(context: LayerOrientationContext): boolean | null {
  const { layerStackUnit, toInteriorUnit, directionSense } = context;
  if (!layerStackUnit || !toInteriorUnit) {
    return null;
  }

  const stackDotInterior =
    layerStackUnit.x * toInteriorUnit.x +
    layerStackUnit.y * toInteriorUnit.y +
    layerStackUnit.z * toInteriorUnit.z;

  let positiveSenseInteriorFirst = stackDotInterior > 0;
  if (directionSense === "NEGATIVE") {
    positiveSenseInteriorFirst = !positiveSenseInteriorFirst;
  }

  return positiveSenseInteriorFirst;
}

function normalizeVector3(x: number, y: number, z: number): { x: number; y: number; z: number } | null {
  const len = Math.hypot(x, y, z);
  if (len <= 1e-9) {
    return null;
  }
  return { x: x / len, y: y / len, z: z / len };
}

function readFlatTransformMatrix(
  manager: IfcManagerLike,
  modelID: number,
  expressId: number,
): number[] | null {
  const ifcAPI = manager.ifcAPI as
    | { GetFlatTransformation?(modelID: number, expressID: number): number[] }
    | undefined;
  if (!ifcAPI?.GetFlatTransformation) {
    return null;
  }

  try {
    const matrix = ifcAPI.GetFlatTransformation(modelID, expressId);
    return Array.isArray(matrix) && matrix.length >= 12 ? matrix : null;
  } catch {
    return null;
  }
}

function translationFromMatrix(matrix: number[]): { x: number; y: number; z: number } {
  return {
    x: readNumeric(matrix[3]) ?? 0,
    y: readNumeric(matrix[7]) ?? 0,
    z: readNumeric(matrix[11]) ?? 0,
  };
}

/** Local +Z axis from a flat IFC transformation matrix (layer-stack positive direction). */
function layerStackUnitFromMatrix(matrix: number[]): { x: number; y: number; z: number } | null {
  const x = readNumeric(matrix[8]) ?? 0;
  const y = readNumeric(matrix[9]) ?? 0;
  const z = readNumeric(matrix[10]) ?? 0;
  return normalizeVector3(x, y, z);
}

function toInteriorUnitFromWall(
  wallCenter: { x: number; y: number; z: number },
  interiorRef: { x: number; y: number; z: number },
): { x: number; y: number; z: number } | null {
  return normalizeVector3(
    interiorRef.x - wallCenter.x,
    interiorRef.y - wallCenter.y,
    interiorRef.z - wallCenter.z,
  );
}

async function resolveInteriorReferencePoint(
  manager: IfcManagerLike,
  modelID: number,
): Promise<{ x: number; y: number; z: number } | null> {
  const spaceIds = await collectExpressIds(manager, modelID, IFCSPACE);
  if (spaceIds.length === 0) {
    return null;
  }

  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  let count = 0;

  for (const spaceId of spaceIds) {
    const matrix = readFlatTransformMatrix(manager, modelID, spaceId);
    if (!matrix) {
      continue;
    }
    const origin = translationFromMatrix(matrix);
    sumX += origin.x;
    sumY += origin.y;
    sumZ += origin.z;
    count += 1;
  }

  if (count === 0) {
    return null;
  }

  return {
    x: sumX / count,
    y: sumY / count,
    z: sumZ / count,
  };
}

function parseMaterialLayerSetNode(node: unknown): RawIfcLayer[] | null {
  if (!node || typeof node !== "object") {
    return null;
  }

  const record = node as Record<string, unknown>;
  const typeName =
    typeof record.type === "string"
      ? record.type
      : typeof record.Type === "string"
        ? record.Type
        : null;

  const materialLayers = record.MaterialLayers;
  if (
    typeName !== "IfcMaterialLayerSet" &&
    !Array.isArray(materialLayers)
  ) {
    return null;
  }

  if (!Array.isArray(materialLayers) || materialLayers.length === 0) {
    return null;
  }

  const layers: RawIfcLayer[] = [];
  for (const layerNode of materialLayers) {
    if (!layerNode || typeof layerNode !== "object") {
      continue;
    }
    const layer = layerNode as Record<string, unknown>;
    const thicknessM = readNumeric(layer.LayerThickness);
    const materialName = extractMaterialName(layer.Material);
    if (thicknessM != null && thicknessM > 0 && materialName) {
      layers.push({
        ifcMaterialName: materialName,
        thickness_mm: Math.round(thicknessM * 1000),
      });
    }
  }

  return layers.length > 0 ? layers : null;
}

function parseMaterialLayerSetUsage(
  node: unknown,
): { layers: RawIfcLayer[]; directionSense: IfcDirectionSense | null } | null {
  if (!node || typeof node !== "object") {
    return null;
  }

  const record = node as Record<string, unknown>;
  const typeName =
    typeof record.type === "string"
      ? record.type
      : typeof record.Type === "string"
        ? record.Type
        : null;

  if (typeName !== "IfcMaterialLayerSetUsage" && record.ForLayerSet == null) {
    return null;
  }

  const forLayerSet = record.ForLayerSet ?? record.forLayerSet;
  const layers = parseMaterialLayerSetNode(forLayerSet);
  if (!layers) {
    return null;
  }

  return {
    layers,
    directionSense: readDirectionSense(record.DirectionSense ?? record.directionSense),
  };
}

function parseMaterialLayersFromTree(root: unknown): {
  layers: RawIfcLayer[];
  directionSense: IfcDirectionSense | null;
} {
  if (!root || typeof root !== "object") {
    return { layers: [], directionSense: null };
  }

  const visitForUsage = (node: unknown): ReturnType<typeof parseMaterialLayerSetUsage> => {
    if (!node || typeof node !== "object") {
      return null;
    }

    const directUsage = parseMaterialLayerSetUsage(node);
    if (directUsage) {
      return directUsage;
    }

    const record = node as Record<string, unknown>;
    for (const value of Object.values(record)) {
      if (Array.isArray(value)) {
        for (const child of value) {
          const nested = visitForUsage(child);
          if (nested) {
            return nested;
          }
        }
      } else if (value && typeof value === "object") {
        const nested = visitForUsage(value);
        if (nested) {
          return nested;
        }
      }
    }

    return null;
  };

  const usage = visitForUsage(root);
  if (usage) {
    return usage;
  }

  const visitForLayerSet = (node: unknown): RawIfcLayer[] | null => {
    if (!node || typeof node !== "object") {
      return null;
    }

    const directSet = parseMaterialLayerSetNode(node);
    if (directSet) {
      return directSet;
    }

    const record = node as Record<string, unknown>;
    for (const value of Object.values(record)) {
      if (Array.isArray(value)) {
        for (const child of value) {
          const nested = visitForLayerSet(child);
          if (nested) {
            return nested;
          }
        }
      } else if (value && typeof value === "object") {
        const nested = visitForLayerSet(value);
        if (nested) {
          return nested;
        }
      }
    }

    return null;
  };

  const layerSet = visitForLayerSet(root);
  return { layers: layerSet ?? [], directionSense: null };
}

function readNumeric(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.value === "number" && Number.isFinite(record.value)) {
      return record.value;
    }
  }
  return null;
}

function readString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.value === "string" && record.value.trim()) {
      return record.value.trim();
    }
  }
  return null;
}

function toExpressId(item: unknown): number | null {
  if (typeof item === "number" && Number.isInteger(item)) {
    return item;
  }
  if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    if (typeof record.expressID === "number") return record.expressID;
    if (typeof record.expressId === "number") return record.expressId;
    if (typeof record.id === "number") return record.id;
  }
  return null;
}

function findQuantityValue(node: unknown, keys: readonly string[]): number | null {
  if (!node || typeof node !== "object") {
    return null;
  }

  const record = node as Record<string, unknown>;

  for (const key of keys) {
    const direct = readNumeric(record[key]);
    if (direct != null && direct > 0) {
      return direct;
    }
  }

  if (Array.isArray(record.HasProperties)) {
    for (const property of record.HasProperties) {
      if (!property || typeof property !== "object") continue;
      const prop = property as Record<string, unknown>;
      const propName =
        readString(prop.Name) ??
        readString(prop.NominalValue) ??
        readString(prop.Description);
      if (!propName) continue;

      const normalizedName = propName.replace(/\s+/g, "");
      for (const key of keys) {
        if (
          normalizedName.toLowerCase().includes(key.toLowerCase()) ||
          propName.toLowerCase().includes(key.toLowerCase())
        ) {
          const nested =
            readNumeric(prop.NominalValue) ??
            readNumeric(prop.AreaValue) ??
            readNumeric(prop.VolumeValue) ??
            readNumeric(prop);
          if (nested != null && nested > 0) {
            return nested;
          }
        }
      }
    }
  }

  for (const value of Object.values(record)) {
    if (Array.isArray(value)) {
      for (const child of value) {
        const nested = findQuantityValue(child, keys);
        if (nested != null && nested > 0) {
          return nested;
        }
      }
    } else if (value && typeof value === "object") {
      const nested = findQuantityValue(value, keys);
      if (nested != null && nested > 0) {
        return nested;
      }
    }
  }

  return null;
}

async function collectExpressIds(
  manager: IfcManagerLike,
  modelID: number,
  type: number,
): Promise<number[]> {
  const items = await manager.getAllItemsOfType(modelID, type, false);
  const ids = items
    .map((item) => toExpressId(item))
    .filter((id): id is number => id != null);
  return [...new Set(ids)];
}

async function sumQuantitiesForType(
  manager: IfcManagerLike,
  modelID: number,
  type: number,
  keys: readonly string[],
): Promise<number> {
  const ids = await collectExpressIds(manager, modelID, type);
  let total = 0;

  for (const id of ids) {
    const [properties, propertySets] = await Promise.all([
      manager.getItemProperties(modelID, id, false),
      manager.getPropertySets(modelID, id, true),
    ]);

    const fromProperties = findQuantityValue(properties, keys);
    if (fromProperties != null) {
      total += fromProperties;
      continue;
    }

    for (const pset of propertySets) {
      const fromPset = findQuantityValue(pset, keys);
      if (fromPset != null) {
        total += fromPset;
        break;
      }
    }
  }

  return total;
}

async function sumSlabFloorArea(
  manager: IfcManagerLike,
  modelID: number,
): Promise<number> {
  const floorSlabArea = await sumQuantitiesForType(manager, modelID, IFCSLAB, AREA_PROPERTY_KEYS);
  const standardSlabArea = await sumQuantitiesForType(
    manager,
    modelID,
    IFCSLABSTANDARDCASE,
    AREA_PROPERTY_KEYS,
  );
  return floorSlabArea + standardSlabArea;
}

async function sumSpaceVolume(
  manager: IfcManagerLike,
  modelID: number,
): Promise<number> {
  return sumQuantitiesForType(manager, modelID, IFCSPACE, VOLUME_PROPERTY_KEYS);
}

type CardinalOrientation = "north" | "south" | "east" | "west";

function emptyWindowAreaByOrientation(): WindowAreaByOrientation {
  return {
    northM2: 0,
    southM2: 0,
    eastM2: 0,
    westM2: 0,
    unknownM2: 0,
  };
}

function azimuthFromNormal(x: number, y: number): number {
  return (Math.atan2(x, y) * (180 / Math.PI) + 360) % 360;
}

function cardinalFromAzimuth(azimuthDeg: number): CardinalOrientation {
  if (azimuthDeg >= 315 || azimuthDeg < 45) return "north";
  if (azimuthDeg >= 45 && azimuthDeg < 135) return "east";
  if (azimuthDeg >= 135 && azimuthDeg < 225) return "south";
  return "west";
}

function readWindowAreaM2(properties: Record<string, unknown>): number | null {
  const width = readNumeric(properties.OverallWidth);
  const height = readNumeric(properties.OverallHeight);
  if (width != null && height != null && width > 0 && height > 0) {
    return width * height;
  }
  return null;
}

function resolveWindowNormal(
  manager: IfcManagerLike,
  modelID: number,
  windowId: number,
): { x: number; y: number } | null {
  const ifcAPI = manager.ifcAPI as
    | { GetFlatTransformation?(modelID: number, expressID: number): number[] }
    | undefined;
  if (!ifcAPI?.GetFlatTransformation) {
    return null;
  }

  try {
    const matrix = ifcAPI.GetFlatTransformation(modelID, windowId);
    if (!Array.isArray(matrix) || matrix.length < 11) {
      return null;
    }

    // Local +Z axis from the flat transformation (typical IfcWindow facing direction).
    const x = readNumeric(matrix[8]) ?? 0;
    const y = readNumeric(matrix[9]) ?? 0;
    const z = readNumeric(matrix[10]) ?? 0;
    const horizontalLen = Math.hypot(x, y);
    if (horizontalLen > 1e-6) {
      return { x: x / horizontalLen, y: y / horizontalLen };
    }

    if (Math.abs(z) > 1e-6) {
      const fallbackX = readNumeric(matrix[4]) ?? 0;
      const fallbackY = readNumeric(matrix[5]) ?? 0;
      const fallbackLen = Math.hypot(fallbackX, fallbackY);
      if (fallbackLen > 1e-6) {
        return { x: fallbackX / fallbackLen, y: fallbackY / fallbackLen };
      }
    }
  } catch {
    return null;
  }

  return null;
}

function dominantWindowOrientationDeg(
  byOrientation: WindowAreaByOrientation,
): number | undefined {
  const ranked = [
    { areaM2: byOrientation.northM2, orientationDeg: 0 },
    { areaM2: byOrientation.eastM2, orientationDeg: 90 },
    { areaM2: byOrientation.southM2, orientationDeg: 180 },
    { areaM2: byOrientation.westM2, orientationDeg: 270 },
  ].sort((a, b) => b.areaM2 - a.areaM2);

  const best = ranked[0];
  if (!best || best.areaM2 <= 0) {
    return undefined;
  }
  return best.orientationDeg;
}

async function sumWindowAreas(
  manager: IfcManagerLike,
  modelID: number,
): Promise<{
  totalM2: number;
  byOrientation: WindowAreaByOrientation;
  dominantOrientationDeg?: number;
}> {
  const windowIds = await collectExpressIds(manager, modelID, IFCWINDOW);
  const byOrientation = emptyWindowAreaByOrientation();
  let total = 0;

  for (const id of windowIds) {
    const properties = (await manager.getItemProperties(modelID, id, false)) as Record<
      string,
      unknown
    >;
    const areaM2 = readWindowAreaM2(properties);
    if (areaM2 == null) {
      continue;
    }

    total += areaM2;
    const normal = resolveWindowNormal(manager, modelID, id);
    if (!normal) {
      // TODO: extract normal vectors for N/S/E/W via IfcLocalPlacement chain
      // when GetFlatTransformation is unavailable (e.g. stripped-down test doubles).
      byOrientation.unknownM2 += areaM2;
      continue;
    }

    const cardinal = cardinalFromAzimuth(azimuthFromNormal(normal.x, normal.y));
    if (cardinal === "north") byOrientation.northM2 += areaM2;
    else if (cardinal === "east") byOrientation.eastM2 += areaM2;
    else if (cardinal === "south") byOrientation.southM2 += areaM2;
    else byOrientation.westM2 += areaM2;
  }

  return {
    totalM2: total,
    byOrientation,
    dominantOrientationDeg: dominantWindowOrientationDeg(byOrientation),
  };
}

function extractMaterialName(materialNode: unknown): string | null {
  if (!materialNode || typeof materialNode !== "object") {
    return null;
  }

  const record = materialNode as Record<string, unknown>;
  return readString(record.Name) ?? readString(record.name);
}

async function extractWallLayers(
  manager: IfcManagerLike,
  modelID: number,
  dbMaterials: DbMaterialOption[],
): Promise<{ wallLayers: ExtractedWallLayer[]; unmatchedMaterials: string[] }> {
  const wallIds = [
    ...(await collectExpressIds(manager, modelID, IFCWALLSTANDARDCASE)),
    ...(await collectExpressIds(manager, modelID, IFCWALL)),
  ];
  const uniqueWallIds = [...new Set(wallIds)];
  const interiorRef = await resolveInteriorReferencePoint(manager, modelID);

  for (const wallId of uniqueWallIds) {
    const materialsTree = await manager.getMaterialsProperties(modelID, wallId, true);
    const parsed = parseMaterialLayersFromTree(materialsTree);
    if (parsed.layers.length === 0) {
      continue;
    }

    const wallMatrix = readFlatTransformMatrix(manager, modelID, wallId);
    const wallCenter = wallMatrix ? translationFromMatrix(wallMatrix) : null;
    const layerStackUnit = wallMatrix ? layerStackUnitFromMatrix(wallMatrix) : null;
    const toInteriorUnit =
      wallCenter && interiorRef
        ? toInteriorUnitFromWall(wallCenter, interiorRef)
        : null;

    const orientedLayers = orderWallLayersIndoorToOutdoor(parsed.layers, {
      layerStackUnit,
      toInteriorUnit,
      directionSense: parsed.directionSense,
    });

    const unmatchedMaterials: string[] = [];
    const wallLayers = orientedLayers.map((layer) => {
      const match = matchIfcMaterialName(layer.ifcMaterialName, dbMaterials);
      if (!match.matched) {
        unmatchedMaterials.push(layer.ifcMaterialName);
      }
      return {
        materialId: match.materialId,
        name: match.name,
        thickness_mm: layer.thickness_mm,
        ifcMaterialName: layer.ifcMaterialName,
        matched: match.matched,
        confidence: match.confidence,
      };
    });

    return { wallLayers, unmatchedMaterials };
  }

  return { wallLayers: [], unmatchedMaterials: [] };
}

export async function extractIfcModelData(
  manager: IfcManagerLike,
  modelID: number,
  dbMaterials: DbMaterialOption[],
  sourceFileName?: string,
): Promise<IfcExtractedData> {
  const [treatedFloorAreaM2, spaceVolumeM3, windowExtraction, wallExtraction] = await Promise.all([
    sumSlabFloorArea(manager, modelID),
    sumSpaceVolume(manager, modelID),
    sumWindowAreas(manager, modelID),
    extractWallLayers(manager, modelID, dbMaterials),
  ]);

  const interiorVolumeM3 =
    spaceVolumeM3 > 0
      ? spaceVolumeM3
      : treatedFloorAreaM2 > 0
        ? treatedFloorAreaM2 * DEFAULT_STOREY_HEIGHT_M
        : 0;

  const needsManualVerification = wallExtraction.unmatchedMaterials.length > 0;

  return {
    treatedFloorAreaM2,
    interiorVolumeM3,
    windowAreaM2: windowExtraction.totalM2,
    windowAreaByOrientation: windowExtraction.byOrientation,
    dominantWindowOrientationDeg: windowExtraction.dominantOrientationDeg,
    wallLayers: wallExtraction.wallLayers,
    unmatchedMaterials: wallExtraction.unmatchedMaterials,
    needsManualVerification,
    sourceFileName,
  };
}
