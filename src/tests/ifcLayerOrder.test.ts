import {
  orderWallLayersIndoorToOutdoor,
  type LayerOrientationContext,
} from "../lib/ifcExtraction";

const plaster = { ifcMaterialName: "Plaster", thickness_mm: 15 };
const insulation = { ifcMaterialName: "Mineral Wool", thickness_mm: 300 };
const brick = { ifcMaterialName: "Brick", thickness_mm: 240 };

describe("IFC wall layer orientation (indoor → outdoor)", () => {
  it("keeps IFC order when layer stack positive direction points toward interior", () => {
    const context: LayerOrientationContext = {
      layerStackUnit: { x: 0, y: 1, z: 0 },
      toInteriorUnit: { x: 0, y: 1, z: 0 },
      directionSense: "POSITIVE",
    };

    const ordered = orderWallLayersIndoorToOutdoor([plaster, insulation, brick], context);
    expect(ordered.map((layer) => layer.ifcMaterialName)).toEqual([
      "Plaster",
      "Mineral Wool",
      "Brick",
    ]);
  });

  it("reverses IFC order when positive stack direction points outward", () => {
    const context: LayerOrientationContext = {
      layerStackUnit: { x: 0, y: -1, z: 0 },
      toInteriorUnit: { x: 0, y: 1, z: 0 },
      directionSense: "POSITIVE",
    };

    const ordered = orderWallLayersIndoorToOutdoor([brick, insulation, plaster], context);
    expect(ordered.map((layer) => layer.ifcMaterialName)).toEqual([
      "Plaster",
      "Mineral Wool",
      "Brick",
    ]);
  });

  it("applies NEGATIVE DirectionSense by inverting stack interpretation", () => {
    const context: LayerOrientationContext = {
      layerStackUnit: { x: 0, y: 1, z: 0 },
      toInteriorUnit: { x: 0, y: 1, z: 0 },
      directionSense: "NEGATIVE",
    };

    const ordered = orderWallLayersIndoorToOutdoor([brick, insulation, plaster], context);
    expect(ordered.map((layer) => layer.ifcMaterialName)).toEqual([
      "Plaster",
      "Mineral Wool",
      "Brick",
    ]);
  });

  it("preserves raw order when spatial context is unavailable", () => {
    const ordered = orderWallLayersIndoorToOutdoor([plaster, insulation, brick], {
      layerStackUnit: null,
      toInteriorUnit: null,
      directionSense: null,
    });
    expect(ordered.map((layer) => layer.ifcMaterialName)).toEqual([
      "Plaster",
      "Mineral Wool",
      "Brick",
    ]);
  });
});
