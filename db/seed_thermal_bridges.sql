-- Seed standard linear thermal bridge coefficients (psi, W/(m.K))

INSERT INTO thermal_bridges (id, name, linear_coefficient_psi) VALUES
  (1, 'Balcony Slab', 0.7),
  (2, 'Roof Edge', 0.15),
  (3, 'Window Frame Junction', 0.05),
  (4, 'Foundation Base', 0.4)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  linear_coefficient_psi = excluded.linear_coefficient_psi;
