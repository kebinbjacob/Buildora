DROP POLICY IF EXISTS "Enable read for all users" ON public.employees;
DROP POLICY IF EXISTS "Enable insert for HR and Admin" ON public.employees;
DROP POLICY IF EXISTS "Enable update for HR and Admin" ON public.employees;

CREATE POLICY "Enable read anon" ON public.employees FOR SELECT TO public USING (true);
CREATE POLICY "Enable insert anon" ON public.employees FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Enable update anon" ON public.employees FOR UPDATE TO public USING (true);
CREATE POLICY "Enable delete anon" ON public.employees FOR DELETE TO public USING (true);
