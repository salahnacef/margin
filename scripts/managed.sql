-- Run after notebook.sql and Neon Auth provisioning. A notebook has exactly
-- one provider identity. Never associate accounts by their email address.
CREATE TABLE IF NOT EXISTS public.margin_owners (
  id text PRIMARY KEY,
  google_id text UNIQUE REFERENCES public."user"(id) ON DELETE CASCADE,
  neon_id uuid UNIQUE REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  CHECK (
    (google_id IS NOT NULL AND neon_id IS NULL AND id = google_id AND id NOT LIKE 'neon:%')
    OR
    (google_id IS NULL AND neon_id IS NOT NULL AND id = 'neon:' || neon_id::text)
  )
);

-- Keep earlier Google-only app versions compatible during rollout.
CREATE OR REPLACE FUNCTION public.margin_register_owner() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.owner LIKE 'neon:%' THEN
    INSERT INTO public.margin_owners (id, neon_id)
      VALUES (NEW.owner, substr(NEW.owner, 6)::uuid) ON CONFLICT (id) DO NOTHING;
  ELSE
    INSERT INTO public.margin_owners (id, google_id)
      VALUES (NEW.owner, NEW.owner) ON CONFLICT (id) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE
  target text;
BEGIN
  LOCK TABLE public.margin_profiles, public.margin_notebooks, public.margin_uploads IN SHARE ROW EXCLUSIVE MODE;
  INSERT INTO public.margin_owners (id, google_id)
    SELECT id, id FROM public."user" ON CONFLICT (id) DO NOTHING;
  FOREACH target IN ARRAY ARRAY['margin_profiles', 'margin_notebooks', 'margin_uploads'] LOOP
    IF EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid = format('public.%I', target)::regclass
      AND conname = target || '_owner_fkey' AND confrelid = 'public.user'::regclass) THEN
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I, ADD CONSTRAINT %I FOREIGN KEY (owner) REFERENCES public.margin_owners(id) ON DELETE CASCADE',
                     target, target || '_owner_fkey', target || '_owner_fkey');
    END IF;
  END LOOP;
END $$;
CREATE OR REPLACE TRIGGER margin_register_owner BEFORE INSERT ON public.margin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.margin_register_owner();
