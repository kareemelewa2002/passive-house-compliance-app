import type { DbMaterialOption } from "./ifcTypes";

export type MaterialMatchResult = {
  materialId: number;
  name: string;
  ifcMaterialName: string;
  matched: boolean;
  confidence: number;
};

const SYNONYM_TARGETS: Record<string, string> = {
  "generic gypsum board": "Gypsum Plaster",
  "gypsum board": "Gypsum Board",
  "gypsum plasterboard": "Gypsum Plaster",
  "plasterboard": "Gypsum Plaster",
  "drywall": "Gypsum Plaster",
  "sheetrock": "Gypsum Plaster",
  "gypboard": "Gypsum Plaster",
  "gypsum": "Gypsum Plaster",
  "gypsum plaster": "Gypsum Plaster",
  "plaster": "Gypsum Plaster",
  "plaster layer": "Plaster Layer",
  "cement plaster": "Cement/Lime Plaster",
  "lime plaster": "Cement/Lime Plaster",
  "generic wall": "Solid Brick",
  "basic wall": "Solid Brick",
  "default": "Reinforced Concrete",
  "undefined": "Reinforced Concrete",
  "brick": "Solid Brick",
  "brick common": "Solid Brick",
  "common brick": "Solid Brick",
  "masonry brick": "Solid Brick",
  "brickwork": "Brickwork",
  "solid brick": "Solid Brick",
  "hollow brick": "Hollow Brick (Poroton)",
  "cavity fill": "Mineral Wool",
  "cavity insulation": "Mineral Wool",
  "cavity insul": "Mineral Wool",
  "poroton": "Hollow Brick (Poroton)",
  "concrete": "Reinforced Concrete",
  "reinforced concrete": "Reinforced Concrete",
  "cast in place": "Reinforced Concrete",
  "cast-in-place": "Reinforced Concrete",
  "cmu": "Reinforced Concrete",
  "blockwork": "Reinforced Concrete",
  "beton": "Reinforced Concrete",
  "stahlbeton": "Reinforced Concrete",
  "stb": "Reinforced Concrete",
  "kalksandstein": "Solid Brick",
  "ks": "Solid Brick",
  "mauerwerk": "Solid Brick",
  "ziegel": "Solid Brick",
  "backstein": "Solid Brick",
  "vollziegel": "Solid Brick",
  "lochziegel": "Hollow Brick (Poroton)",
  "hohlziegel": "Hollow Brick (Poroton)",
  "porotonstein": "Hollow Brick (Poroton)",
  "daemmung": "Mineral Wool",
  "wdvs": "EPS (Expanded Polystyrene)",
  "mineralwolle": "Mineral Wool",
  "miwo": "Mineral Wool",
  "waermedaemmung": "Mineral Wool",
  "putz": "Gypsum Plaster",
  "gips": "Gypsum Plaster",
  "gipskarton": "Gypsum Board",
  "rigips": "Gypsum Board",
  "trockenbau": "Gypsum Board",
  "estrich": "Cement/Lime Plaster",
  "screed": "Cement/Lime Plaster",
  "zementestrich": "Cement/Lime Plaster",
  "aac": "AAC (Autoclaved Aerated Concrete)",
  "mineral wool": "Mineral Wool",
  "insulation mineral wool": "Mineral Wool",
  "insulation": "Insulation (Mineral Wool)",
  "glass wool": "Mineral Wool",
  "rock wool": "Mineral Wool",
  "mineral": "Mineral Wool",
  "batt": "Mineral Wool",
  "rigid": "PUR/PIR Rigid Foam",
  "thermal": "Mineral Wool",
  "eps": "EPS (Expanded Polystyrene)",
  "expanded polystyrene": "EPS (Expanded Polystyrene)",
  "polystyrene": "EPS (Expanded Polystyrene)",
  "xps": "XPS (Extruded Polystyrene)",
  "extruded polystyrene": "XPS (Extruded Polystyrene)",
  "phenolic": "Phenolic Foam",
  "pur": "PUR/PIR Rigid Foam",
  "pir": "PUR/PIR Rigid Foam",
  "rigid foam": "PUR/PIR Rigid Foam",
  "cellulose": "Cellulose Fiber Insulation",
  "wood fiber": "Wood Fiber Board",
  "hempcrete": "Hempcrete",
  "hemp": "Lime Hemp Insulation",
  "aerogel": "Aerogel Blanket",
  "foamglas": "Foamglas (Cellular Glass)",
  "cellular glass": "Foamglas (Cellular Glass)",
  "timber": "Timber Softwood",
  "softwood": "Timber Softwood",
  "osb": "OSB Board",
  "plywood": "Plywood",
  "vapor barrier": "PE Vapor Barrier Foil",
  "pe foil": "PE Vapor Barrier Foil",
  "intello": "Smart Vapor Retarder (Type: Intello)",
  "breather membrane": "Breather Membrane",
  "air cavity": "Unventilated Air Cavity 25mm (Equivalent)",
};

const KEYWORD_RULES: Array<{ pattern: RegExp; target: string }> = [
  { pattern: /\b(generic wall|basic wall)\b/, target: "Solid Brick" },
  { pattern: /\b(default|undefined)\b/, target: "Reinforced Concrete" },
  {
    pattern: /\b(lochziegel|hohlziegel|poroton|hohlblock|hollow brick)\b/,
    target: "Hollow Brick (Poroton)",
  },
  {
    pattern: /\b(common brick|brick common|masonry brick|kalksandstein|mauerwerk|ziegel|backstein|vollziegel)\b/,
    target: "Solid Brick",
  },
  {
    pattern: /\bcavity\b.*\b(fill|insul|insulation)\b|\b(fill|insul|insulation)\b.*\bcavity\b/,
    target: "Mineral Wool",
  },
  {
    pattern: /\b(cast[\s-]?in[\s-]?place|stahlbeton|stb|beton|cmu|blockwork|concrete block)\b/,
    target: "Reinforced Concrete",
  },
  { pattern: /\bconcrete\b/, target: "Reinforced Concrete" },
  { pattern: /\bwdvs\b/, target: "EPS (Expanded Polystyrene)" },
  { pattern: /\b(eps|expanded polystyrene)\b/, target: "EPS (Expanded Polystyrene)" },
  { pattern: /\b(xps|extruded polystyrene)\b/, target: "XPS (Extruded Polystyrene)" },
  { pattern: /\b(mineralwolle|miwo|daemmung|waermedaemmung)\b/, target: "Mineral Wool" },
  { pattern: /\b(zementputz|kalkputz)\b/, target: "Cement/Lime Plaster" },
  { pattern: /(gipskarton|rigips|trockenbau)/, target: "Gypsum Board" },
  { pattern: /\b(estrich|screed|zementestrich)\b/, target: "Cement/Lime Plaster" },
  { pattern: /\b(putz|gips)\b/, target: "Gypsum Plaster" },
  { pattern: /\b(phenolic foam|phenolic)\b/, target: "Phenolic Foam" },
  { pattern: /\b(aerogel)\b/, target: "Aerogel Blanket" },
  { pattern: /\b(foamglas|cellular glass)\b/, target: "Foamglas (Cellular Glass)" },
  { pattern: /\b(hempcrete)\b/, target: "Hempcrete" },
  { pattern: /\b(mineral wool|glass wool|rock wool|mineral)\b/, target: "Mineral Wool" },
  { pattern: /\bpolystyrene\b/, target: "EPS (Expanded Polystyrene)" },
  { pattern: /\b(insulation|batt|rigid|thermal)\b/, target: "Mineral Wool" },
  {
    pattern: /\b(gypsum|gypboard|plasterboard|drywall|sheetrock)\b/,
    target: "Gypsum Plaster",
  },
];

function foldGermanUmlauts(value: string): string {
  return value
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
}

function normalizeMaterialName(value: string): string {
  return foldGermanUmlauts(value.trim().toLowerCase())
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array<number>(b.length + 1).fill(0),
  );

  for (let i = 0; i <= a.length; i += 1) matrix[i]![0] = i;
  for (let j = 0; j <= b.length; j += 1) matrix[0]![j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i]![j] = Math.min(
        matrix[i - 1]![j]! + 1,
        matrix[i]![j - 1]! + 1,
        matrix[i - 1]![j - 1]! + cost,
      );
    }
  }

  return matrix[a.length]![b.length]!;
}

function similarityScore(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) {
    const shorter = Math.min(a.length, b.length);
    const longer = Math.max(a.length, b.length);
    return shorter / longer;
  }
  const distance = levenshteinDistance(a, b);
  return 1 - distance / Math.max(a.length, b.length);
}

function findMaterialByName(
  dbMaterials: DbMaterialOption[],
  targetName: string,
): DbMaterialOption | undefined {
  const normalizedTarget = normalizeMaterialName(targetName);
  return dbMaterials.find(
    (material) => normalizeMaterialName(material.name) === normalizedTarget,
  );
}

function matchByKeyword(
  normalized: string,
  dbMaterials: DbMaterialOption[],
): DbMaterialOption | undefined {
  for (const rule of KEYWORD_RULES) {
    if (!rule.pattern.test(normalized)) {
      continue;
    }
    return findMaterialByName(dbMaterials, rule.target);
  }
  return undefined;
}

function matchByCommaTokens(
  trimmedName: string,
  dbMaterials: DbMaterialOption[],
): DbMaterialOption | undefined {
  if (!trimmedName.includes(",")) {
    return undefined;
  }

  const tokens = trimmedName
    .split(",")
    .map((part) => normalizeMaterialName(part))
    .filter(Boolean);
  if (tokens.length < 2) {
    return undefined;
  }

  for (const token of tokens) {
    const synonymTarget = SYNONYM_TARGETS[token];
    if (synonymTarget) {
      const synonymMatch = findMaterialByName(dbMaterials, synonymTarget);
      if (synonymMatch) {
        return synonymMatch;
      }
    }
    const keywordMatch = matchByKeyword(token, dbMaterials);
    if (keywordMatch) {
      return keywordMatch;
    }
  }

  const joined = normalizeMaterialName(tokens.join(" "));
  const joinedSynonym = SYNONYM_TARGETS[joined];
  if (joinedSynonym) {
    return findMaterialByName(dbMaterials, joinedSynonym);
  }

  const joinedKeyword = matchByKeyword(joined, dbMaterials);
  if (joinedKeyword) {
    return joinedKeyword;
  }

  const hasBrick = tokens.some((token) => /\bbrick\b/.test(token));
  const hasCommon = tokens.some((token) => /\bcommon\b/.test(token));
  const hasHollow = tokens.some((token) => /\b(hollow|poroton|loch|hohl)\b/.test(token));
  if (hasBrick && hasHollow) {
    return findMaterialByName(dbMaterials, "Hollow Brick (Poroton)");
  }
  if (hasBrick && hasCommon) {
    return findMaterialByName(dbMaterials, "Solid Brick");
  }

  const hasCavity = tokens.some((token) => /\bcavity\b/.test(token));
  const hasFill = tokens.some((token) => /\b(fill|insul|insulation)\b/.test(token));
  if (hasCavity && hasFill) {
    return findMaterialByName(dbMaterials, "Mineral Wool");
  }

  return undefined;
}

export function matchIfcMaterialName(
  ifcMaterialName: string,
  dbMaterials: DbMaterialOption[],
  minConfidence = 0.72,
): MaterialMatchResult {
  const trimmedName = ifcMaterialName.trim();
  const normalized = normalizeMaterialName(trimmedName);
  const fallback = dbMaterials[0];

  if (!trimmedName || !fallback) {
    return {
      materialId: fallback?.id ?? 0,
      name: fallback?.name ?? "Unknown",
      ifcMaterialName: trimmedName,
      matched: false,
      confidence: 0,
    };
  }

  const exact = findMaterialByName(dbMaterials, trimmedName);
  if (exact) {
    return {
      materialId: exact.id,
      name: exact.name,
      ifcMaterialName: trimmedName,
      matched: true,
      confidence: 1,
    };
  }

  const synonymTarget = SYNONYM_TARGETS[normalized];
  if (synonymTarget) {
    const synonymMatch = findMaterialByName(dbMaterials, synonymTarget);
    if (synonymMatch) {
      return {
        materialId: synonymMatch.id,
        name: synonymMatch.name,
        ifcMaterialName: trimmedName,
        matched: true,
        confidence: 0.95,
      };
    }
  }

  const commaTokenMatch = matchByCommaTokens(trimmedName, dbMaterials);
  if (commaTokenMatch) {
    return {
      materialId: commaTokenMatch.id,
      name: commaTokenMatch.name,
      ifcMaterialName: trimmedName,
      matched: true,
      confidence: 0.92,
    };
  }

  const keywordMatch = matchByKeyword(normalized, dbMaterials);
  if (keywordMatch) {
    return {
      materialId: keywordMatch.id,
      name: keywordMatch.name,
      ifcMaterialName: trimmedName,
      matched: true,
      confidence: 0.9,
    };
  }

  let best: DbMaterialOption | null = null;
  let bestScore = 0;

  for (const material of dbMaterials) {
    const score = similarityScore(normalized, normalizeMaterialName(material.name));
    if (score > bestScore) {
      bestScore = score;
      best = material;
    }
  }

  if (best && bestScore >= minConfidence) {
    return {
      materialId: best.id,
      name: best.name,
      ifcMaterialName: trimmedName,
      matched: true,
      confidence: bestScore,
    };
  }

  return {
    materialId: fallback.id,
    name: fallback.name,
    ifcMaterialName: trimmedName,
    matched: false,
    confidence: bestScore,
  };
}
