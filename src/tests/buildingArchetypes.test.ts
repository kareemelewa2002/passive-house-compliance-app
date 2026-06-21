import {
  BUILDING_ARCHETYPES,
  wallLayersFromArchetype,
} from "../lib/buildingArchetypes";

describe("buildingArchetypes", () => {
  const materialNames = new Map<number, string>([
    [131, "Gypsum Plaster"],
    [113, "Solid Brick"],
    [104, "PUR/PIR Rigid Foam"],
    [111, "Reinforced Concrete"],
  ]);

  it("defines six presets with unique ids", () => {
    const ids = BUILDING_ARCHETYPES.map((a) => a.id);
    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(6);
  });

  it("maps finish, structure, and insulation into three wall layers", () => {
    const passivhaus = BUILDING_ARCHETYPES.find((a) => a.id === "winter-passivhaus");
    expect(passivhaus).toBeDefined();

    const layers = wallLayersFromArchetype(passivhaus!.inputs, materialNames);
    expect(layers).toHaveLength(3);
    expect(layers[0]!.materialId).toBe(131);
    expect(layers[1]!.materialId).toBe(111);
    expect(layers[2]!.materialId).toBe(104);
    expect(layers[1]!.thickness_mm).toBe(200);
    expect(layers[2]!.thickness_mm).toBe(300);
  });
});
