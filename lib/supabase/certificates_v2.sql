-- LearnHub certificates v2: company letterhead, internship date range,
-- signing HR. Run once in Supabase SQL Editor (same project as .env.local).

ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS company TEXT NOT NULL DEFAULT 'adis';
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS date_from DATE;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS date_to DATE;
ALTER TABLE public.certificates ADD COLUMN IF NOT EXISTS signed_by TEXT;

-- Backfill old rows so every certificate renders.
UPDATE public.certificates SET company = 'adis' WHERE company IS NULL OR company = '';
UPDATE public.certificates SET date_to = completion_date WHERE date_to IS NULL;
