ALTER TABLE public.templates ADD COLUMN IF NOT EXISTS default_for text;
CREATE UNIQUE INDEX IF NOT EXISTS templates_default_for_unique ON public.templates(default_for) WHERE default_for IS NOT NULL;