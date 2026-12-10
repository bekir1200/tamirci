-- Fiyat teklifi: ustanın istediği tutar, müşteriye sunulan tutar ve müşterinin reddi.
ALTER TABLE repair_requests ADD COLUMN IF NOT EXISTS technician_quote_amount numeric(12, 2)
  CHECK (technician_quote_amount IS NULL OR technician_quote_amount >= 0);
ALTER TABLE repair_requests ADD COLUMN IF NOT EXISTS customer_quote_amount numeric(12, 2)
  CHECK (customer_quote_amount IS NULL OR customer_quote_amount >= 0);
ALTER TABLE repair_requests ADD COLUMN IF NOT EXISTS quote_rejected_at timestamptz;
