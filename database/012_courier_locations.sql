-- Kuryenin yalnızca son konumu tutulur; geçmiş saklanmaz.
CREATE TABLE IF NOT EXISTS courier_locations (
  courier_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy_m real,
  updated_at timestamptz NOT NULL DEFAULT now()
);
