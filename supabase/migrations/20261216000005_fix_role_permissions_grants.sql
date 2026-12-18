GRANT SELECT ON public.role_permissions TO authenticated, anon;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "role_permissions_select_all" ON public.role_permissions;
CREATE POLICY "role_permissions_select_all" ON public.role_permissions FOR SELECT TO authenticated, anon USING (true);
