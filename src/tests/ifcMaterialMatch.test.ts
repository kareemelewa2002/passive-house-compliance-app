import { matchIfcMaterialName } from "../lib/ifcMaterialMatch";

describe("matchIfcMaterialName", () => {
  const dbMaterials = [
    { id: 131, name: "Gypsum Plaster", type: "Plasters & Finishes" },
    { id: 124, name: "Gypsum Board", type: "Wood & Boards" },
    { id: 132, name: "Cement/Lime Plaster", type: "Plasters & Finishes" },
    { id: 113, name: "Solid Brick", type: "Masonry & Concrete" },
    { id: 114, name: "Hollow Brick (Poroton)", type: "Masonry & Concrete" },
    { id: 111, name: "Reinforced Concrete", type: "Masonry & Concrete" },
    { id: 117, name: "Concrete Block (CMU)", type: "Masonry & Concrete" },
    { id: 101, name: "Mineral Wool", type: "Insulation" },
    { id: 102, name: "EPS (Expanded Polystyrene)", type: "Insulation" },
    { id: 103, name: "XPS (Extruded Polystyrene)", type: "Insulation" },
    { id: 107, name: "Phenolic Foam", type: "Insulation" },
  ];

  it("maps generic gypsum board to gypsum plaster via synonym table", () => {
    const result = matchIfcMaterialName("Generic Gypsum Board", dbMaterials);
    expect(result.matched).toBe(true);
    expect(result.name).toBe("Gypsum Plaster");
    expect(result.materialId).toBe(131);
  });

  it("maps Revit generic wall strings to solid brick", () => {
    const result = matchIfcMaterialName("Basic Wall: Generic - 200mm", dbMaterials);
    expect(result.matched).toBe(true);
    expect(result.name).toBe("Solid Brick");
    expect(result.materialId).toBe(113);
  });

  it("maps undefined/default IFC placeholders to reinforced concrete", () => {
    const result = matchIfcMaterialName("Default", dbMaterials);
    expect(result.matched).toBe(true);
    expect(result.name).toBe("Reinforced Concrete");
    expect(result.materialId).toBe(111);
  });

  it("maps drywall and plasterboard aliases to gypsum plaster", () => {
    expect(matchIfcMaterialName("Drywall", dbMaterials).name).toBe("Gypsum Plaster");
    expect(matchIfcMaterialName("Plasterboard 12.5mm", dbMaterials).name).toBe(
      "Gypsum Plaster",
    );
  });

  it("maps insulation keywords to expanded database materials", () => {
    expect(matchIfcMaterialName("Rigid Insulation Layer", dbMaterials).name).toBe(
      "Mineral Wool",
    );
    expect(matchIfcMaterialName("EPS Rigid Board", dbMaterials).name).toBe(
      "EPS (Expanded Polystyrene)",
    );
    expect(matchIfcMaterialName("XPS Board", dbMaterials).name).toBe(
      "XPS (Extruded Polystyrene)",
    );
    expect(matchIfcMaterialName("Phenolic Panel", dbMaterials).name).toBe("Phenolic Foam");
  });

  it("maps concrete and CMU strings to masonry targets", () => {
    expect(matchIfcMaterialName("Cast-in-Place Concrete", dbMaterials).name).toBe(
      "Reinforced Concrete",
    );
    expect(matchIfcMaterialName("CMU Block", dbMaterials).name).toBe("Reinforced Concrete");
  });

  it("returns an exact database match when available", () => {
    const result = matchIfcMaterialName("Mineral Wool", dbMaterials);
    expect(result.matched).toBe(true);
    expect(result.confidence).toBe(1);
    expect(result.materialId).toBe(101);
  });

  it("flags unknown materials for manual verification", () => {
    const result = matchIfcMaterialName("Exotic Nano Foam X9000", dbMaterials);
    expect(result.matched).toBe(false);
    expect(result.name).toBe("Gypsum Plaster");
  });

  it("maps German masonry and concrete names from DACH BIM exports", () => {
    expect(matchIfcMaterialName("Kalksandstein", dbMaterials).name).toBe("Solid Brick");
    expect(matchIfcMaterialName("Kalksandstein", dbMaterials).materialId).toBe(113);
    expect(matchIfcMaterialName("Mauerwerk KS 24", dbMaterials).name).toBe("Solid Brick");
    expect(matchIfcMaterialName("Lochziegel 12DF", dbMaterials).name).toBe(
      "Hollow Brick (Poroton)",
    );
    expect(matchIfcMaterialName("Stahlbeton Wand", dbMaterials).name).toBe(
      "Reinforced Concrete",
    );
    expect(matchIfcMaterialName("STB Decke 200", dbMaterials).materialId).toBe(111);
  });

  it("maps Revit brick and cavity layer names from IFC exports", () => {
    const brick = matchIfcMaterialName("Brick, Common", dbMaterials);
    expect(brick.matched).toBe(true);
    expect(brick.name).toBe("Solid Brick");
    expect(brick.materialId).toBe(113);

    expect(matchIfcMaterialName("brick common", dbMaterials).materialId).toBe(113);
    expect(matchIfcMaterialName("Common Brick", dbMaterials).materialId).toBe(113);
    expect(matchIfcMaterialName("Masonry Brick", dbMaterials).materialId).toBe(113);

    const cavity = matchIfcMaterialName("Cavity Fill", dbMaterials);
    expect(cavity.matched).toBe(true);
    expect(cavity.name).toBe("Mineral Wool");
    expect(cavity.materialId).toBe(101);

    expect(matchIfcMaterialName("Cavity Insulation", dbMaterials).materialId).toBe(101);
    expect(matchIfcMaterialName("Cavity, Fill", dbMaterials).materialId).toBe(101);
  });

  it("maps German insulation and finish names including umlaut variants", () => {
    expect(matchIfcMaterialName("Dämmung Mineralwolle 140", dbMaterials).name).toBe(
      "Mineral Wool",
    );
    expect(matchIfcMaterialName("EPS Daemmung", dbMaterials).name).toBe(
      "EPS (Expanded Polystyrene)",
    );
    expect(matchIfcMaterialName("WDVS Fassade", dbMaterials).name).toBe(
      "EPS (Expanded Polystyrene)",
    );
    expect(matchIfcMaterialName("MiWo 040", dbMaterials).name).toBe("Mineral Wool");
    expect(matchIfcMaterialName("Gipskartonplatte", dbMaterials).name).toBe("Gypsum Board");
    expect(matchIfcMaterialName("Trockenbauwand", dbMaterials).name).toBe("Gypsum Board");
    expect(matchIfcMaterialName("Zementestrich 50mm", dbMaterials).name).toBe(
      "Cement/Lime Plaster",
    );
    expect(matchIfcMaterialName("Estrich", dbMaterials).materialId).toBe(132);
  });
});
