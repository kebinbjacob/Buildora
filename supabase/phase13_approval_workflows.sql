-- ==========================================
-- Phase 13: Super Admin Approval Workflows
-- ==========================================

-- 1. Add manager override to employees table
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS manager_id uuid REFERENCES public.employees(id);

-- 2. Create the custom approval workflow rules table
CREATE TABLE IF NOT EXISTS public.approval_workflows (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    module text NOT NULL, -- e.g., 'LEAVE', 'PROCUREMENT', 'EXPENSE'
    step_order integer NOT NULL,
    approver_type text NOT NULL, -- 'ROLE', 'USER', 'DIRECT_MANAGER', 'PROJECT_MANAGER'
    approver_value text, -- e.g., 'HR_MANAGER' or a specific user's UUID
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. RLS Policies to prevent Next.js Anon Lockout
ALTER TABLE public.approval_workflows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable read anon" ON public.approval_workflows;
CREATE POLICY "Enable read anon" ON public.approval_workflows FOR SELECT TO public USING (true);
DROP POLICY IF EXISTS "Enable insert anon" ON public.approval_workflows;
CREATE POLICY "Enable insert anon" ON public.approval_workflows FOR INSERT TO public WITH CHECK (true);
DROP POLICY IF EXISTS "Enable update anon" ON public.approval_workflows;
CREATE POLICY "Enable update anon" ON public.approval_workflows FOR UPDATE TO public USING (true);
DROP POLICY IF EXISTS "Enable delete anon" ON public.approval_workflows;
CREATE POLICY "Enable delete anon" ON public.approval_workflows FOR DELETE TO public USING (true);
