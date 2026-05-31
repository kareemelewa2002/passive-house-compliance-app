-- Climate-only seed data: climate zones and monthly climate values.

-- Climate zone headers (6 entries)
INSERT OR IGNORE INTO climate_zones (name, design_winter_tout, design_summer_tout) VALUES
('Cairo-Almaza (Hot Arid)',                            5.0, 38.0),
('Central Europe - Würzburg (Temperate Continental)', -12.0, 32.0),
('Nordic Subarctic - Oslo (Severe Winter)',           -18.0, 28.0),
('US Southwest - Phoenix (Extreme Desert Load)',        2.0, 44.0),
('Maritime Temperate - London (Overcast/Mild)',        -2.0, 30.0),
('Equatorial Tropical - Singapore (Constant Core)',   21.0, 34.0);

-- Monthly climate data (12 months per zone = 72 rows)

-- Zone 1 Cairo
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(1, 0, 14.0,  45.0, 110.0, 225.0, 110.0, 145.0),
(1, 1, 15.5,  50.0, 120.0, 215.0, 120.0, 165.0),
(1, 2, 18.5,  58.0, 140.0, 195.0, 140.0, 205.0),
(1, 3, 22.5,  68.0, 165.0, 170.0, 165.0, 255.0),
(1, 4, 26.5,  78.0, 190.0, 145.0, 190.0, 305.0),
(1, 5, 29.0,  85.0, 210.0, 125.0, 210.0, 345.0),
(1, 6, 30.0,  88.0, 220.0, 120.0, 220.0, 360.0),
(1, 7, 30.0,  86.0, 215.0, 125.0, 215.0, 350.0),
(1, 8, 28.0,  78.0, 195.0, 145.0, 195.0, 310.0),
(1, 9, 25.0,  68.0, 170.0, 170.0, 170.0, 260.0),
(1,10, 20.5,  55.0, 140.0, 205.0, 140.0, 200.0),
(1,11, 16.0,  47.0, 115.0, 220.0, 115.0, 155.0);

-- Zone 2 Würzburg
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(2, 0, -1.0, 14.0, 24.0,  72.0, 24.0,  28.0),
(2, 1,  0.5, 16.0, 32.0,  88.0, 32.0,  40.0),
(2, 2,  4.5, 24.0, 55.0, 112.0, 55.0,  80.0),
(2, 3,  9.0, 34.0, 82.0, 128.0, 82.0, 125.0),
(2, 4, 13.5, 46.0,110.0, 138.0,110.0, 170.0),
(2, 5, 17.0, 54.0,132.0, 145.0,132.0, 210.0),
(2, 6, 19.0, 57.0,138.0, 150.0,138.0, 225.0),
(2, 7, 18.5, 50.0,122.0, 145.0,122.0, 195.0),
(2, 8, 14.5, 36.0, 92.0, 128.0, 92.0, 145.0),
(2, 9,  9.5, 26.0, 60.0, 112.0, 60.0,  95.0),
(2,10,  4.5, 18.0, 36.0,  92.0, 36.0,  50.0),
(2,11,  1.0, 14.0, 26.0,  78.0, 26.0,  32.0);

-- Zone 3 Oslo
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(3, 0, -5.5,  3.0,  8.0,  35.0,  8.0,   8.0),
(3, 1, -5.0,  4.0, 12.0,  50.0, 12.0,  16.0),
(3, 2, -1.5, 10.0, 30.0,  78.0, 30.0,  50.0),
(3, 3,  3.5, 22.0, 62.0, 102.0, 62.0, 110.0),
(3, 4,  9.5, 40.0,105.0, 122.0,105.0, 185.0),
(3, 5, 14.5, 58.0,150.0, 130.0,150.0, 245.0),
(3, 6, 16.8, 65.0,162.0, 132.0,162.0, 255.0),
(3, 7, 15.5, 52.0,132.0, 125.0,132.0, 205.0),
(3, 8, 11.0, 30.0, 78.0, 102.0, 78.0, 125.0),
(3, 9,  6.0, 14.0, 36.0,  78.0, 36.0,  62.0),
(3,10,  1.0,  6.0, 16.0,  55.0, 16.0,  24.0),
(3,11, -3.0,  3.0,  9.0,  40.0,  9.0,  10.0);

-- Zone 4 Phoenix
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(4, 0, 12.5, 50.0,125.0,245.0,125.0,160.0),
(4, 1, 15.5, 56.0,140.0,232.0,140.0,185.0),
(4, 2, 19.5, 65.0,165.0,210.0,165.0,230.0),
(4, 3, 24.0, 76.0,195.0,182.0,195.0,285.0),
(4, 4, 29.0, 88.0,228.0,150.0,228.0,350.0),
(4, 5, 33.5, 96.0,250.0,122.0,250.0,400.0),
(4, 6, 35.5,100.0,260.0,112.0,260.0,425.0),
(4, 7, 35.0, 97.0,252.0,118.0,252.0,410.0),
(4, 8, 32.0, 88.0,230.0,138.0,230.0,360.0),
(4, 9, 26.0, 74.0,190.0,176.0,190.0,290.0),
(4,10, 18.5, 60.0,150.0,220.0,150.0,215.0),
(4,11, 13.0, 52.0,128.0,240.0,128.0,170.0);

-- Zone 5 London
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(5, 0,  5.0, 10.0, 18.0, 48.0, 18.0, 20.0),
(5, 1,  5.5, 11.0, 22.0, 58.0, 22.0, 28.0),
(5, 2,  7.5, 15.0, 35.0, 78.0, 35.0, 50.0),
(5, 3, 10.0, 21.0, 52.0, 94.0, 52.0, 82.0),
(5, 4, 13.5, 30.0, 74.0,108.0, 74.0,120.0),
(5, 5, 16.0, 38.0, 92.0,120.0, 92.0,155.0),
(5, 6, 18.0, 42.0,104.0,124.0,104.0,172.0),
(5, 7, 18.0, 37.0, 94.0,120.0, 94.0,160.0),
(5, 8, 16.0, 28.0, 72.0,108.0, 72.0,118.0),
(5, 9, 13.0, 20.0, 48.0, 88.0, 48.0, 78.0),
(5,10,  9.0, 13.0, 28.0, 64.0, 28.0, 40.0),
(5,11,  6.0, 10.0, 20.0, 52.0, 20.0, 24.0);

-- Zone 6 Singapore
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(6, 0, 26.6, 45.0,160.0,152.0,160.0,265.0),
(6, 1, 26.9, 46.0,162.0,150.0,162.0,270.0),
(6, 2, 27.3, 48.0,168.0,146.0,168.0,282.0),
(6, 3, 27.8, 50.0,172.0,142.0,172.0,292.0),
(6, 4, 28.0, 52.0,176.0,138.0,176.0,300.0),
(6, 5, 27.9, 53.0,178.0,136.0,178.0,304.0),
(6, 6, 27.6, 54.0,180.0,134.0,180.0,306.0),
(6, 7, 27.4, 53.0,178.0,136.0,178.0,304.0),
(6, 8, 27.3, 51.0,174.0,140.0,174.0,296.0),
(6, 9, 27.2, 49.0,170.0,144.0,170.0,288.0),
(6,10, 27.0, 47.0,166.0,148.0,166.0,278.0),
(6,11, 26.7, 45.0,162.0,151.0,162.0,268.0);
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

-- Monthly climate data (12 months per zone)

-- Zone 1 Cairo
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(1, 0, 14.0,  45.0, 110.0, 225.0, 110.0, 145.0),
(1, 1, 15.5,  50.0, 120.0, 215.0, 120.0, 165.0),
(1, 2, 18.5,  58.0, 140.0, 195.0, 140.0, 205.0),
(1, 3, 22.5,  68.0, 165.0, 170.0, 165.0, 255.0),
(1, 4, 26.5,  78.0, 190.0, 145.0, 190.0, 305.0),
(1, 5, 29.0,  85.0, 210.0, 125.0, 210.0, 345.0),
(1, 6, 30.0,  88.0, 220.0, 120.0, 220.0, 360.0),
(1, 7, 30.0,  86.0, 215.0, 125.0, 215.0, 350.0),
(1, 8, 28.0,  78.0, 195.0, 145.0, 195.0, 310.0),
(1, 9, 25.0,  68.0, 170.0, 170.0, 170.0, 260.0),
(1,10, 20.5,  55.0, 140.0, 205.0, 140.0, 200.0),
(1,11, 16.0,  47.0, 115.0, 220.0, 115.0, 155.0);

-- Zone 2 Würzburg
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(2, 0, -1.0, 14.0, 24.0,  72.0, 24.0,  28.0),
(2, 1,  0.5, 16.0, 32.0,  88.0, 32.0,  40.0),
(2, 2,  4.5, 24.0, 55.0, 112.0, 55.0,  80.0),
(2, 3,  9.0, 34.0, 82.0, 128.0, 82.0, 125.0),
(2, 4, 13.5, 46.0,110.0, 138.0,110.0, 170.0),
(2, 5, 17.0, 54.0,132.0, 145.0,132.0, 210.0),
(2, 6, 19.0, 57.0,138.0, 150.0,138.0, 225.0),
(2, 7, 18.5, 50.0,122.0, 145.0,122.0, 195.0),
(2, 8, 14.5, 36.0, 92.0, 128.0, 92.0, 145.0),
(2, 9,  9.5, 26.0, 60.0, 112.0, 60.0,  95.0),
(2,10,  4.5, 18.0, 36.0,  92.0, 36.0,  50.0),
(2,11,  1.0, 14.0, 26.0,  78.0, 26.0,  32.0);

-- Zone 3 Oslo
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(3, 0, -5.5,  3.0,  8.0,  35.0,  8.0,   8.0),
(3, 1, -5.0,  4.0, 12.0,  50.0, 12.0,  16.0),
(3, 2, -1.5, 10.0, 30.0,  78.0, 30.0,  50.0),
(3, 3,  3.5, 22.0, 62.0, 102.0, 62.0, 110.0),
(3, 4,  9.5, 40.0,105.0, 122.0,105.0, 185.0),
(3, 5, 14.5, 58.0,150.0, 130.0,150.0, 245.0),
(3, 6, 16.8, 65.0,162.0, 132.0,162.0, 255.0),
(3, 7, 15.5, 52.0,132.0, 125.0,132.0, 205.0),
(3, 8, 11.0, 30.0, 78.0, 102.0, 78.0, 125.0),
(3, 9,  6.0, 14.0, 36.0,  78.0, 36.0,  62.0),
(3,10,  1.0,  6.0, 16.0,  55.0, 16.0,  24.0),
(3,11, -3.0,  3.0,  9.0,  40.0,  9.0,  10.0);

-- Zone 4 Phoenix
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(4, 0, 12.5, 50.0,125.0,245.0,125.0,160.0),
(4, 1, 15.5, 56.0,140.0,232.0,140.0,185.0),
(4, 2, 19.5, 65.0,165.0,210.0,165.0,230.0),
(4, 3, 24.0, 76.0,195.0,182.0,195.0,285.0),
(4, 4, 29.0, 88.0,228.0,150.0,228.0,350.0),
(4, 5, 33.5, 96.0,250.0,122.0,250.0,400.0),
(4, 6, 35.5,100.0,260.0,112.0,260.0,425.0),
(4, 7, 35.0, 97.0,252.0,118.0,252.0,410.0),
(4, 8, 32.0, 88.0,230.0,138.0,230.0,360.0),
(4, 9, 26.0, 74.0,190.0,176.0,190.0,290.0),
(4,10, 18.5, 60.0,150.0,220.0,150.0,215.0),
(4,11, 13.0, 52.0,128.0,240.0,128.0,170.0);

-- Zone 5 London
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(5, 0,  5.0, 10.0, 18.0, 48.0, 18.0, 20.0),
(5, 1,  5.5, 11.0, 22.0, 58.0, 22.0, 28.0),
(5, 2,  7.5, 15.0, 35.0, 78.0, 35.0, 50.0),
(5, 3, 10.0, 21.0, 52.0, 94.0, 52.0, 82.0),
(5, 4, 13.5, 30.0, 74.0,108.0, 74.0,120.0),
(5, 5, 16.0, 38.0, 92.0,120.0, 92.0,155.0),
(5, 6, 18.0, 42.0,104.0,124.0,104.0,172.0),
(5, 7, 18.0, 37.0, 94.0,120.0, 94.0,160.0),
(5, 8, 16.0, 28.0, 72.0,108.0, 72.0,118.0),
(5, 9, 13.0, 20.0, 48.0, 88.0, 48.0, 78.0),
(5,10,  9.0, 13.0, 28.0, 64.0, 28.0, 40.0),
(5,11,  6.0, 10.0, 20.0, 52.0, 20.0, 24.0);

-- Zone 6 Singapore
REPLACE INTO climate_monthly_data
  (climate_zone_id, month_index, avg_tout, irradiance_north, irradiance_east, irradiance_south, irradiance_west, irradiance_horizontal)
VALUES
(6, 0, 26.6, 45.0,160.0,152.0,160.0,265.0),
(6, 1, 26.9, 46.0,162.0,150.0,162.0,270.0),
(6, 2, 27.3, 48.0,168.0,146.0,168.0,282.0),
(6, 3, 27.8, 50.0,172.0,142.0,172.0,292.0),
(6, 4, 28.0, 52.0,176.0,138.0,176.0,300.0),
(6, 5, 27.9, 53.0,178.0,136.0,178.0,304.0),
(6, 6, 27.6, 54.0,180.0,134.0,180.0,306.0),
(6, 7, 27.4, 53.0,178.0,136.0,178.0,304.0),
(6, 8, 27.3, 51.0,174.0,140.0,174.0,296.0),
(6, 9, 27.2, 49.0,170.0,144.0,170.0,288.0),
(6,10, 27.0, 47.0,166.0,148.0,166.0,278.0),
(6,11, 26.7, 45.0,162.0,151.0,162.0,268.0);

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
