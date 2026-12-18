-- Phase 0, Task d: Foundation (project_members, project-scoped RLS template, append-only audit_log)

-- 1. project_members table
CREATE TABLE IF NOT EXISTS public.project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  UNIQUE (project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON public.project_members(project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON public.project_members(user_id);

ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

-- Reusable helper: check if current user is a member of the given project
CREATE OR REPLACE FUNCTION public.is_project_member(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.project_members pm
    WHERE pm.project_id = p_project_id
      AND pm.user_id = auth.uid()
  );
$$;

-- Policies for project_members
DROP POLICY IF EXISTS "project_members_select" ON public.project_members;
CREATE POLICY "project_members_select" ON public.project_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_project_member(project_id)
    OR public.has_permission(auth.uid(), 'projects', 'manage')
  );

DROP POLICY IF EXISTS "project_members_insert" ON public.project_members;
CREATE POLICY "project_members_insert" ON public.project_members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission(auth.uid(), 'projects', 'manage'));

DROP POLICY IF EXISTS "project_members_update" ON public.project_members;
CREATE POLICY "project_members_update" ON public.project_members
  FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(), 'projects', 'manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'projects', 'manage'));

DROP POLICY IF EXISTS "project_members_delete" ON public.project_members;
CREATE POLICY "project_members_delete" ON public.project_members
  FOR DELETE TO authenticated
  USING (public.has_permission(auth.uid(), 'projects', 'manage'));

-- ============================================================================
-- REUSABLE PROJECT-SCOPED RLS POLICY TEMPLATE (for all future project tables)
-- ============================================================================
-- ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "<table_name>_project_select" ON public.<table_name>
--   FOR SELECT TO authenticated
--   USING (public.is_project_member(project_id) OR public.has_permission(auth.uid(), '<module>', 'view_all'));
-- CREATE POLICY "<table_name>_project_insert" ON public.<table_name>
--   FOR INSERT TO authenticated
--   WITH CHECK (public.is_project_member(project_id) AND public.has_permission(auth.uid(), '<module>', 'create'));
-- CREATE POLICY "<table_name>_project_update" ON public.<table_name>
--   FOR UPDATE TO authenticated
--   USING (public.is_project_member(project_id) AND public.has_permission(auth.uid(), '<module>', 'edit'))
--   WITH CHECK (public.is_project_member(project_id) AND public.has_permission(auth.uid(), '<module>', 'edit'));
-- ============================================================================

-- 2. Generic append-only audit_log table & trigger
CREATE TABLE IF NOT EXISTS public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  record_id text NOT NULL,
  action text NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  changed_by uuid DEFAULT auth.uid(),
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_table_record ON public.audit_log(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_changed_at ON public.audit_log(changed_at DESC);

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

-- Enforce append-only: revoke UPDATE and DELETE from client roles
REVOKE UPDATE, DELETE ON public.audit_log FROM authenticated, anon;

DROP POLICY IF EXISTS "audit_log_select_admin" ON public.audit_log;
CREATE POLICY "audit_log_select_admin" ON public.audit_log
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'settings', 'view'));

CREATE OR REPLACE FUNCTION public.fn_audit_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record_id text;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    v_record_id := COALESCE((to_jsonb(OLD)->>'id'), '');
    INSERT INTO public.audit_log (table_name, record_id, action, old_data, changed_by)
    VALUES (TG_TABLE_NAME, v_record_id, TG_OP, to_jsonb(OLD), auth.uid());
    RETURN OLD;
  ELSIF (TG_OP = 'UPDATE') THEN
    v_record_id := COALESCE((to_jsonb(NEW)->>'id'), '');
    INSERT INTO public.audit_log (table_name, record_id, action, old_data, new_data, changed_by)
    VALUES (TG_TABLE_NAME, v_record_id, TG_OP, to_jsonb(OLD), to_jsonb(NEW), auth.uid());
    RETURN NEW;
  ELSE
    v_record_id := COALESCE((to_jsonb(NEW)->>'id'), '');
    INSERT INTO public.audit_log (table_name, record_id, action, new_data, changed_by)
    VALUES (TG_TABLE_NAME, v_record_id, TG_OP, to_jsonb(NEW), auth.uid());
    RETURN NEW;
  END IF;
END;
$$;

-- Attach audit_log trigger to projects, employees, approval_workflows, payroll_runs, expenses, receipts
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['projects', 'employees', 'approval_workflows', 'payroll_runs', 'expenses', 'receipts']
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I', t, t);
      EXECUTE format(
        'CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log()',
        t, t
      );
    END IF;
  END LOOP;
END $$;
