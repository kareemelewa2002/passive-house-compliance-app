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

COMMIT;
