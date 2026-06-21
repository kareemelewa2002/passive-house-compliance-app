-- Core seed data for materials, thermal bridges, and window typologies.
-- Idempotent by design: REPLACE keeps stable IDs across reseeds.

BEGIN TRANSACTION;

-- ---------------------------------------------------------------------------
-- MATERIALS (23 entries including legacy aliases)
-- ---------------------------------------------------------------------------
REPLACE INTO materials (
  id, name, lambda_w_mk, density_kg_m3, specific_heat_j_kgk,
  vapor_diffusion_resistance_mu, color_hex
) VALUES
  (101, 'Mineral Wool', 0.037, 45, 840, 1, '#FFF9C4'),
  (102, 'EPS (Expanded Polystyrene)', 0.036, 20, 1450, 30, '#E3F2FD'),
  (103, 'XPS (Extruded Polystyrene)', 0.034, 35, 1450, 150, '#BBDEFB'),
  (104, 'PUR/PIR Rigid Foam', 0.025, 32, 1400, 60, '#C5CAE9'),
  (105, 'Cellulose Fiber Insulation', 0.040, 55, 2100, 2, '#DCE775'),
  (106, 'Wood Fiber Board', 0.045, 160, 2100, 5, '#AED581'),
  (111, 'Reinforced Concrete', 2.10, 2400, 880, 80, '#B0BEC5'),
  (112, 'AAC (Autoclaved Aerated Concrete)', 0.14, 500, 1000, 5, '#CFD8DC'),
  (113, 'Solid Brick', 0.77, 1800, 840, 10, '#FFCCBC'),
  (114, 'Hollow Brick (Poroton)', 0.20, 800, 840, 10, '#FFAB91'),
  (121, 'Timber Softwood', 0.13, 450, 1600, 50, '#FFCC80'),
  (122, 'OSB Board', 0.13, 620, 1600, 100, '#D7CCC8'),
  (123, 'Plywood', 0.13, 600, 1600, 80, '#BCAAA4'),
  (124, 'Gypsum Board', 0.25, 800, 1090, 10, '#F5F5F5'),
  (131, 'Gypsum Plaster', 0.35, 1100, 1090, 10, '#ECEFF1'),
  (132, 'Cement/Lime Plaster', 0.87, 1700, 840, 15, '#E0E0E0'),
  (141, 'PE Vapor Barrier Foil', 0.33, 920, 1900, 100000, '#90CAF9'),
  (142, 'Smart Vapor Retarder (Type: Intello)', 0.17, 120, 1400, 25, '#80DEEA'),
  (143, 'Breather Membrane', 0.20, 110, 1400, 3, '#B2EBF2'),
  (151, 'Unventilated Air Cavity 25mm (Equivalent)', 0.15, 1.2, 1005, 1, '#E1F5FE'),
  -- Legacy aliases retained for compatibility with existing tests/demo code.
  (1, 'Insulation (Mineral Wool)', 0.04, 200, 840, NULL, '#FFF9C4'),
  (4, 'Brickwork', 1.20, 1900, 840, NULL, '#FFCCBC'),
  (8, 'Plaster Layer', 0.50, 1300, 840, NULL, '#F0F4C3');

-- ---------------------------------------------------------------------------
-- THERMAL BRIDGES (7 entries)
-- ---------------------------------------------------------------------------
REPLACE INTO thermal_bridges (id, name, linear_coefficient_psi) VALUES
  (101, 'Uninsulated Cantilever Balcony', 0.70),
  (102, 'Isokorb Thermally Broken Balcony', 0.15),
  (103, 'Standard Window Installation', 0.04),
  (104, 'PH-Optimized Window Installation', 0.01),
  (105, 'Uninsulated Slab-on-Grade Edge', 0.50),
  (106, 'PH-Insulated Slab-on-Grade Edge', 0.05),
  (107, 'Roof-to-Wall Junction', 0.10);

-- ---------------------------------------------------------------------------
-- WINDOW TYPOLOGIES (5 entries)
-- ---------------------------------------------------------------------------
REPLACE INTO window_typologies (
  id, name, u_glazing, u_frame, psi_spacer, g_value, frame_fraction
) VALUES
  -- Decomposition tuned so ISO-10077 composite Uw (with typical demo-window spacer term)
  -- lands close to the target archetype values.
  (1, 'Single Glazed Air', 5.80, 5.20, 0.065, 0.85, 0.18),          -- Uw ~= 5.8 W/m²K
  (2, 'Double Glazed Air', 2.70, 2.40, 0.045, 0.75, 0.20),          -- Uw ~= 2.7 W/m²K
  (3, 'Double Glazed Argon', 1.20, 1.45, 0.040, 0.60, 0.24),        -- Uw ~= 1.2 W/m²K
  (4, 'Triple Glazed Argon', 0.80, 1.05, 0.035, 0.50, 0.25),        -- Uw ~= 0.8 W/m²K
  (5, 'PH-Certified Triple Wood', 0.70, 0.85, 0.030, 0.50, 0.25);   -- Uw ~= 0.7 W/m²K

-- ---------------------------------------------------------------------------
-- MATERIALS (ASHRAE / European expansion, IDs 107-110, 115-117, 125-127, 133-137, 144-145)
-- ---------------------------------------------------------------------------
REPLACE INTO materials (
  id, name, lambda_w_mk, density_kg_m3, specific_heat_j_kgk,
  vapor_diffusion_resistance_mu, color_hex
) VALUES
  (107, 'Phenolic Foam', 0.022, 40, 1400, 50, '#E8EAF6'),
  (108, 'Foamglas (Cellular Glass)', 0.045, 140, 840, 100000, '#CFD8DC'),
  (109, 'Aerogel Blanket', 0.015, 180, 1000, 3, '#B3E5FC'),
  (110, 'Hempcrete', 0.080, 300, 1600, 5, '#C5E1A5'),
  (115, 'Rammed Earth', 1.50, 2000, 840, 15, '#A1887F'),
  (116, 'Natural Stone (Granite/Limestone)', 2.80, 2600, 900, 50, '#9E9E9E'),
  (117, 'Concrete Block (CMU)', 0.51, 1400, 880, 15, '#BDBDBD'),
  (125, 'Aluminum Sheet', 160.0, 2700, 900, 100000, '#B0BEC5'),
  (126, 'Steel Structural Framing', 50.0, 7850, 450, 100000, '#78909C'),
  (127, 'Zinc Cladding', 110.0, 7130, 380, 100000, '#90A4AE'),
  (133, 'Ceramic Tile', 1.30, 2300, 840, 50, '#ECEFF1'),
  (134, 'Hardwood Flooring', 0.17, 700, 1600, 50, '#8D6E63'),
  (135, 'MDF', 0.14, 750, 1600, 50, '#A1887F'),
  (136, 'Cork Board', 0.045, 120, 1800, 3, '#BCAAA4'),
  (137, 'Lime Hemp Insulation', 0.060, 35, 1600, 2, '#DCEDC8'),
  (144, 'EPDM Membrane', 0.25, 1200, 2000, 100000, '#424242'),
  (145, 'Copper Cladding', 380.0, 8960, 385, 100000, '#B87333');

-- ---------------------------------------------------------------------------
-- THERMAL BRIDGES (expansion, IDs 108-111)
-- ---------------------------------------------------------------------------
REPLACE INTO thermal_bridges (id, name, linear_coefficient_psi) VALUES
  (108, 'Parapet Wall Junction', 0.25),
  (109, 'Structural Steel Penetration', 0.35),
  (110, 'Corner Junction (External)', 0.15),
  (111, 'Intermediate Floor Edge (Uninsulated)', 0.20);

-- ---------------------------------------------------------------------------
-- WINDOW TYPOLOGIES (expansion, IDs 6-8)
-- ---------------------------------------------------------------------------
REPLACE INTO window_typologies (
  id, name, u_glazing, u_frame, psi_spacer, g_value, frame_fraction
) VALUES
  (6, 'Double Glazed Low-E Argon', 0.90, 1.10, 0.038, 0.55, 0.22),       -- Uw ~= 0.95 W/m²K
  (7, 'Quadruple Glazed Krypton', 0.45, 0.75, 0.030, 0.45, 0.26),          -- Uw ~= 0.55 W/m²K
  (8, 'Aluminum Frame Thermal Break', 1.10, 1.80, 0.042, 0.58, 0.28);     -- Uw ~= 1.35 W/m²K

-- ---------------------------------------------------------------------------
-- COST & EMBODIED CARBON — key materials (USD/m³ and kg CO₂e/m³)
-- Negative carbon values indicate carbon sequestration (biogenic materials).
-- ---------------------------------------------------------------------------
UPDATE materials SET cost_per_m3 = 60,   embodied_carbon_kg_co2e_per_m3 = 35   WHERE id = 101; -- Mineral Wool
UPDATE materials SET cost_per_m3 = 180,  embodied_carbon_kg_co2e_per_m3 = 90   WHERE id = 104; -- PUR/PIR Rigid Foam
UPDATE materials SET cost_per_m3 = 200,  embodied_carbon_kg_co2e_per_m3 = -50  WHERE id = 106; -- Wood Fiber Board
UPDATE materials SET cost_per_m3 = 120,  embodied_carbon_kg_co2e_per_m3 = 350  WHERE id = 111; -- Reinforced Concrete
UPDATE materials SET cost_per_m3 = 90,   embodied_carbon_kg_co2e_per_m3 = 180  WHERE id = 113; -- Solid Brick
UPDATE materials SET cost_per_m3 = 85,   embodied_carbon_kg_co2e_per_m3 = 160  WHERE id = 114; -- Hollow Brick (Poroton)
UPDATE materials SET cost_per_m3 = 150,  embodied_carbon_kg_co2e_per_m3 = -200 WHERE id = 121; -- Timber Softwood
UPDATE materials SET cost_per_m3 = 80,   embodied_carbon_kg_co2e_per_m3 = 120  WHERE id = 131; -- Gypsum Plaster
UPDATE materials SET cost_per_m3 = 5,    embodied_carbon_kg_co2e_per_m3 = 2    WHERE id = 141; -- PE Vapor Barrier Foil
UPDATE materials SET cost_per_m3 = 0,    embodied_carbon_kg_co2e_per_m3 = 0    WHERE id = 151; -- Unventilated Air Cavity
-- Additional common materials
UPDATE materials SET cost_per_m3 = 75,   embodied_carbon_kg_co2e_per_m3 = 40   WHERE id = 102; -- EPS
UPDATE materials SET cost_per_m3 = 95,   embodied_carbon_kg_co2e_per_m3 = 55   WHERE id = 103; -- XPS
UPDATE materials SET cost_per_m3 = 70,   embodied_carbon_kg_co2e_per_m3 = -150 WHERE id = 105; -- Cellulose Fiber
UPDATE materials SET cost_per_m3 = 100,  embodied_carbon_kg_co2e_per_m3 = 120  WHERE id = 112; -- AAC
UPDATE materials SET cost_per_m3 = 120,  embodied_carbon_kg_co2e_per_m3 = 50   WHERE id = 122; -- OSB Board
UPDATE materials SET cost_per_m3 = 140,  embodied_carbon_kg_co2e_per_m3 = 50   WHERE id = 123; -- Plywood
UPDATE materials SET cost_per_m3 = 90,   embodied_carbon_kg_co2e_per_m3 = 100  WHERE id = 124; -- Gypsum Board
UPDATE materials SET cost_per_m3 = 70,   embodied_carbon_kg_co2e_per_m3 = 110  WHERE id = 132; -- Cement/Lime Plaster

COMMIT;
