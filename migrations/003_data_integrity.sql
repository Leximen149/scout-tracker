-- Guard against invalid WhatsApp statuses written outside the app.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'scouts_whatsapp_status_check'
    ) THEN
        ALTER TABLE scouts
            ADD CONSTRAINT scouts_whatsapp_status_check
            CHECK (whatsapp_status IN ('not_invited', 'invited'));
    END IF;
END $$;

-- Emails are stored lower-case by the app; enforce case-insensitive uniqueness
-- at the database level too.
CREATE UNIQUE INDEX IF NOT EXISTS idx_scouts_college_email_lower ON scouts (LOWER(college_email));
CREATE UNIQUE INDEX IF NOT EXISTS idx_admins_email_lower ON admins (LOWER(email));

CREATE INDEX IF NOT EXISTS idx_ranks_sort_order ON ranks (sort_order);
