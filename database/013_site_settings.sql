-- Admin panelinden yönetilen ayarlar. Gizli değerler uygulama tarafında şifrelenerek yazılır.
CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL
);
