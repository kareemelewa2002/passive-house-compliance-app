-- Window typologies
INSERT OR IGNORE INTO window_typologies (name, u_glazing, u_frame, psi_spacer, g_value, frame_fraction) VALUES
('PH-Certified Triple Wood Insulated',        0.55, 0.75, 0.030, 0.50, 0.25),
('Ultra High-Perf Quadruple PVC (Krypton)',   0.35, 0.70, 0.025, 0.40, 0.28),
('Advanced Triple PVC (Argon Fill)',          0.75, 0.95, 0.032, 0.52, 0.24),
('Standard Double PVC (Low-E)',               1.20, 1.40, 0.040, 0.60, 0.22),
('Thermally Broken Aluminum Double',          1.40, 2.20, 0.045, 0.55, 0.20),
('Standard Double Aluminum (Uninsulated)',    2.80, 3.80, 0.055, 0.70, 0.18),
('Single Pane Historic Wood Frame',           5.70, 2.80, 0.000, 0.82, 0.15);

-- Climate zone headers
INSERT OR IGNORE INTO climate_zones (name, design_winter_tout, design_summer_tout) VALUES
('Cairo-Almaza (Hot Arid)',                            5.0, 38.0),
('Central Europe - Würzburg (Temperate Continental)', -12.0, 32.0),
('Nordic Subarctic - Oslo (Severe Winter)',           -18.0, 28.0),
('US Southwest - Phoenix (Extreme Desert Load)',        2.0, 44.0),
('Maritime Temperate - London (Overcast/Mild)',        -2.0, 30.0),
('Equatorial Tropical - Singapore (Constant Core)',   21.0, 34.0);

-- Monthly climate data (2 representative months per zone)
-- Cairo-Almaza (id=1)
INSERT OR IGNORE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(1, 0, 13.5, 45.0, 110.0, 220.0, 110.0, 140.0),
(1, 6, 28.0, 85.0, 210.0, 120.0, 210.0, 340.0);

-- Central Europe - Würzburg (id=2)
INSERT OR IGNORE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(2, 0, -1.5, 15.0,  25.0,  75.0,  25.0,  30.0),
(2, 6, 18.5, 55.0, 140.0, 160.0, 140.0, 220.0);

-- Nordic Subarctic - Oslo (id=3)
INSERT OR IGNORE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(3, 0, -4.5,  5.0,  10.0,  45.0,  10.0,  12.0),
(3, 6, 17.2, 65.0, 155.0, 145.0, 155.0, 240.0);

-- US Southwest - Phoenix (id=4)
INSERT OR IGNORE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(4, 0, 12.8, 50.0, 125.0, 245.0, 125.0, 155.0),
(4, 6, 34.8, 95.0, 240.0, 110.0, 240.0, 380.0);

-- Maritime Temperate - London (id=5)
INSERT OR IGNORE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(5, 0,  4.3, 12.0,  18.0,  50.0,  18.0,  22.0),
(5, 6, 17.9, 45.0, 115.0, 130.0, 115.0, 185.0);

-- Equatorial Tropical - Singapore (id=6)
INSERT OR IGNORE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(6, 0, 26.5, 40.0, 160.0, 150.0, 160.0, 260.0),
(6, 6, 27.4, 60.0, 175.0, 135.0, 175.0, 280.0);

-- ==========================================
-- SEED DEMO PROJECT (Annual Balance Validation)
-- ==========================================
INSERT OR IGNORE INTO projects
  (name, description, indoor_rh_pct, climate_zone_id,
   treated_floor_area_m2, interior_volume_m3,
   ventilation_ach, hrv_efficiency, internal_heat_gains_w_m2)
VALUES (
  'Demo Passive House - Central Europe',
  'Reference project for annual balance validation. 150 m² TFA, Würzburg climate.',
  50.0,
  2,       -- Central Europe - Würzburg
  150.0,   -- TFA
  375.0,   -- Volume (2.5m ceiling height × 150 m²)
  0.3,     -- ACH
  0.85,    -- HRV efficiency
  2.1      -- Internal gains W/m²
);
