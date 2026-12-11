-- Teslim yöntemi ve iletişim onayı kaydı (talep), onay kaydı (usta başvurusu).
ALTER TABLE repair_requests ADD COLUMN IF NOT EXISTS delivery_method varchar(10) NOT NULL DEFAULT 'courier';
ALTER TABLE repair_requests DROP CONSTRAINT IF EXISTS repair_requests_delivery_method_check;
ALTER TABLE repair_requests ADD CONSTRAINT repair_requests_delivery_method_check CHECK (delivery_method IN ('courier', 'in_person'));
ALTER TABLE repair_requests ADD COLUMN IF NOT EXISTS contact_consent_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS application_consent_at timestamptz;
