-- Panel de control del administrador (/#admin): quién entra, quién quiere unirse y quién pagó.
ALTER TABLE usuarios ADD COLUMN ultimo_ingreso INTEGER; -- ms: última vez que entró o volvió a la web con su sesión
ALTER TABLE usuarios ADD COLUMN ingresos INTEGER NOT NULL DEFAULT 0; -- cuántas veces ha entrado

-- Quien pulsa "pagar" (Club o paquete) queda apuntado: así se ve quién quiere entrar y aún no pagó.
CREATE TABLE IF NOT EXISTS solicitudes (
  usuario_id TEXT NOT NULL,
  tipo TEXT NOT NULL,            -- 'club' | 'paquete:<id>'
  medio TEXT NOT NULL,           -- 'transferencia' | 'paypal'
  fecha INTEGER NOT NULL,        -- la última vez que lo pidió
  veces INTEGER NOT NULL DEFAULT 1,
  descartada INTEGER,            -- ms: el administrador la quitó de pendientes
  PRIMARY KEY (usuario_id, tipo)
);

-- Visitas anónimas por día (un navegador cuenta una vez al día). Sin datos personales.
CREATE TABLE IF NOT EXISTS visitas (
  dia TEXT PRIMARY KEY,          -- AAAA-MM-DD en hora de Ecuador
  n INTEGER NOT NULL DEFAULT 0
);
