import {
  GLASER_MAGNUS_A,
  GLASER_MAGNUS_B,
  GLASER_MAGNUS_BASE_PA,
  MAGNUS_A,
  MAGNUS_B,
  MAGNUS_BASE_PA,
} from "./constants";

/** Magnus–Tetens coefficient set. Thesis uses Alduchov & Eskridge; Glaser uses EN ISO 13788. */
export type MagnusVariant = "thesis" | "glaser";

interface MagnusCoefficients {
  basePa: number;
  a: number;
  b: number;
}

export function magnusCoefficients(variant: MagnusVariant = "thesis"): MagnusCoefficients {
  if (variant === "glaser") {
    return { basePa: GLASER_MAGNUS_BASE_PA, a: GLASER_MAGNUS_A, b: GLASER_MAGNUS_B };
  }
  return { basePa: MAGNUS_BASE_PA, a: MAGNUS_A, b: MAGNUS_B };
}

/**
 * Saturation vapor pressure e_s(T) in Pa.
 * Thesis (default): e_s = 610.94 · exp(17.625·T / (T + 243.04)), T in °C.
 */
export function saturationVaporPressurePa(
  tempC: number,
  variant: MagnusVariant = "thesis",
): number {
  if (!Number.isFinite(tempC)) {
    throw new Error("Temperature must be a finite number (°C).");
  }
  const { basePa, a, b } = magnusCoefficients(variant);
  return basePa * Math.exp((a * tempC) / (tempC + b));
}

/** Map a temperature profile node array to saturation vapor pressure values (Pa). */
export function saturationVaporPressureProfile(
  temperaturesC: number[],
  variant: MagnusVariant = "thesis",
): number[] {
  return temperaturesC.map((tempC) => saturationVaporPressurePa(tempC, variant));
}

/** Partial vapor pressure from relative humidity at a given air temperature (Pa). */
export function partialVaporPressurePa(
  tempC: number,
  rhPct: number,
  variant: MagnusVariant = "thesis",
): number {
  if (!Number.isFinite(rhPct) || rhPct <= 0 || rhPct > 100) {
    throw new Error("Relative humidity must be between 0 (exclusive) and 100 (%).");
  }
  return (rhPct / 100) * saturationVaporPressurePa(tempC, variant);
}

/** Invert Magnus: dew point (°C) from actual partial vapor pressure (Pa). */
export function dewPointFromPartialPressurePa(
  pActualPa: number,
  variant: MagnusVariant = "thesis",
): number {
  if (!Number.isFinite(pActualPa) || pActualPa <= 0) {
    throw new Error("Partial vapor pressure must be a positive finite number (Pa).");
  }
  const { basePa, a, b } = magnusCoefficients(variant);
  const ratio = Math.log(pActualPa / basePa);
  return (b * ratio) / (a - ratio);
}

/** Dew point (°C) from air temperature and relative humidity (%). */
export function dewPointC(
  tempC: number,
  rhPct: number,
  variant: MagnusVariant = "thesis",
): number {
  if (!Number.isFinite(tempC)) {
    throw new Error("Air temperature must be a finite number (°C).");
  }
  return dewPointFromPartialPressurePa(partialVaporPressurePa(tempC, rhPct, variant), variant);
}
