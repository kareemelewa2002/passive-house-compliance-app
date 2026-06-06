export type ExtractedWallLayer = {
  materialId: number;
  name: string;
  thickness_mm: number;
  ifcMaterialName: string;
  matched: boolean;
  confidence: number;
};

export type WindowAreaByOrientation = {
  northM2: number;
  southM2: number;
  eastM2: number;
  westM2: number;
  unknownM2: number;
};

export type IfcExtractedData = {
  treatedFloorAreaM2: number;
  interiorVolumeM3: number;
  windowAreaM2: number;
  windowAreaByOrientation?: WindowAreaByOrientation;
  dominantWindowOrientationDeg?: number;
  wallLayers: ExtractedWallLayer[];
  unmatchedMaterials: string[];
  needsManualVerification: boolean;
  sourceFileName?: string;
};

export type DbMaterialOption = {
  id: number;
  name: string;
  type?: string;
};
