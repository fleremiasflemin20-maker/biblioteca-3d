-- «Entrar con Encaja» (cuenta única de Encaja Lab): qué cuenta de Encaja corresponde a qué cuenta del Club.
-- El Worker también la crea solo si falta (worker/encaja.ts).
CREATE TABLE IF NOT EXISTS enlaces_encaja (encaja TEXT PRIMARY KEY, usuario_id TEXT NOT NULL, creado INTEGER NOT NULL);
