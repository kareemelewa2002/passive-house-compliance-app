-- Seed reference material data for thermal calculations.
-- Unit conventions:
--   lambda_w_mk: W/(m.K)
--   density_kg_m3: kg/m^3
--   specific_heat_j_kgk: J/(kg.K)

INSERT INTO materials (id, name, lambda_w_mk, density_kg_m3, specific_heat_j_kgk) VALUES
  (1, 'Insulation (Mineral Wool)', 0.04, 200, 840),
  (2, 'Polystyrene Foam', 0.035, 30, 1450),
  (3, 'Concrete', 2.0, 2400, 840),
  (4, 'Brickwork', 1.2, 1900, 840),
  (5, 'Sand-lime Brick', 0.95, 1800, 840),
  (6, 'Wood (Softwood)', 0.13, 500, 1600),
  (7, 'Glass (Standard)', 0.8, 2500, 750),
  (8, 'Plaster Layer', 0.50, 1300, 840),
  (9, 'Aerated Concrete', 0.15, 500, 1000),
  (10, 'Chipboard', 0.2, 600, 2000)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  lambda_w_mk = excluded.lambda_w_mk,
  density_kg_m3 = excluded.density_kg_m3,
  specific_heat_j_kgk = excluded.specific_heat_j_kgk;

-- Assign default UI hex colors for wall-section rendering.
UPDATE materials SET color_hex = '#FFF9C4' WHERE name = 'Insulation (Mineral Wool)';
UPDATE materials SET color_hex = '#E3F2FD' WHERE name = 'Polystyrene Foam';
UPDATE materials SET color_hex = '#B0BEC5' WHERE name = 'Concrete';
UPDATE materials SET color_hex = '#FFCCBC' WHERE name = 'Brickwork';
UPDATE materials SET color_hex = '#F5F5F5' WHERE name = 'Sand-lime Brick';
UPDATE materials SET color_hex = '#FFCC80' WHERE name = 'Wood (Softwood)';
UPDATE materials SET color_hex = '#B3E5FC' WHERE name = 'Glass (Standard)';
UPDATE materials SET color_hex = '#F0F4C3' WHERE name = 'Plaster Layer';
UPDATE materials SET color_hex = '#CFD8DC' WHERE name = 'Aerated Concrete';
UPDATE materials SET color_hex = '#D7CCC8' WHERE name = 'Chipboard';
