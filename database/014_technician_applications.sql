-- Usta başvurusu: hesap pasif açılır, admin onaylayınca aktif olur.
ALTER TABLE users ADD COLUMN IF NOT EXISTS technician_application varchar(10) CHECK (technician_application IN ('pending'));
