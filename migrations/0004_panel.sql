-- Panel de cada usuario: su STL de regalo, las novedades que publica el administrador
-- (promociones, combos y avisos de STL nuevos) y la última vez que abrió su panel.
CREATE TABLE IF NOT EXISTS regalos (
  usuario_id TEXT PRIMARY KEY,   -- una cuenta, un regalo
  modelo TEXT NOT NULL,          -- id de src/data/catalogo.json con archivos en R2
  fecha INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS novedades (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,            -- 'promo' | 'combo' | 'stl'
  titulo TEXT NOT NULL,
  texto TEXT,
  precio TEXT,                   -- precio de la oferta, en USD
  antes TEXT,                    -- precio normal, para tacharlo
  enlace TEXT,                   -- https://… opcional; sin él, el botón abre WhatsApp
  modelos TEXT,                  -- JSON: ids del catálogo que incluye (combos y STL)
  creado INTEGER NOT NULL,
  vence INTEGER                  -- ms; NULL = no caduca
);
CREATE INDEX IF NOT EXISTS novedades_creado ON novedades (creado);

ALTER TABLE usuarios ADD COLUMN visto INTEGER; -- última vez que abrió su panel (ms)
