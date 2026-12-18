-- Phase 2: Subcontracts, Measurement Sheets, Payment Certificates, Variations,
-- Labor Cost Allocation (isolated from payroll_runs), Equipment Usage/Maintenance, Stock Transfers

-- 1. Subcontracts
CREATE TABLE IF NOT EXISTS public.subcontracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  contractor_id uuid REFERENCES public.contractors(id),
  contract_number text NOT NULL UNIQUE,
  title text NOT NULL,
  contract_value numeric(14,2) NOT NULL DEFAULT 0,
  retention_pct numeric(5,2) NOT NULL DEFAULT 5.00 CHECK (retention_pct BETWEEN 0 AND 100),
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 2. Measurement Sheets
CREATE TABLE IF NOT EXISTS public.measurement_sheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  subcontract_id uuid NOT NULL REFERENCES public.subcontracts(id) ON DELETE CASCADE,
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  sheet_number text NOT NULL UNIQUE,
  measured_qty numeric(14,3) NOT NULL DEFAULT 0,
  unit text NOT NULL,
  unit_rate numeric(14,2) NOT NULL DEFAULT 0,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 3. Payment Certificates (IPC)
CREATE TABLE IF NOT EXISTS public.payment_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  subcontract_id uuid NOT NULL REFERENCES public.subcontracts(id) ON DELETE CASCADE,
  cert_number text NOT NULL UNIQUE,
  gross_amount numeric(14,2) NOT NULL DEFAULT 0,
  retention_amount numeric(14,2) NOT NULL DEFAULT 0,
  gst_rate numeric(5,2) NOT NULL DEFAULT 0,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  net_payable numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 4. Variations
CREATE TABLE IF NOT EXISTS public.variations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  subcontract_id uuid REFERENCES public.subcontracts(id) ON DELETE SET NULL,
  variation_number text NOT NULL UNIQUE,
  description text NOT NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 5. Labor Cost Allocation (kept isolated from payroll_runs)
CREATE TABLE IF NOT EXISTS public.labor_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  employee_id uuid NOT NULL REFERENCES public.employees(id),
  work_date date NOT NULL DEFAULT CURRENT_DATE,
  hours numeric(8,2) NOT NULL DEFAULT 0,
  allocated_cost numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 6. Equipment Usage & Maintenance
CREATE TABLE IF NOT EXISTS public.equipment_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  equipment_id uuid NOT NULL REFERENCES public.equipment(id),
  cost_code_id uuid REFERENCES public.cost_codes(id),
  usage_date date NOT NULL DEFAULT CURRENT_DATE,
  hours_used numeric(8,2) NOT NULL DEFAULT 0,
  hourly_rate numeric(14,2) NOT NULL DEFAULT 0,
  total_cost numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.equipment_maintenance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  equipment_id uuid NOT NULL REFERENCES public.equipment(id),
  maintenance_date date NOT NULL DEFAULT CURRENT_DATE,
  description text NOT NULL,
  cost numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 7. Stock Transfers
CREATE TABLE IF NOT EXISTS public.stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  from_store_id uuid NOT NULL REFERENCES public.stores(id),
  to_store_id uuid NOT NULL REFERENCES public.stores(id),
  item_name text NOT NULL,
  unit text NOT NULL,
  quantity numeric(14,3) NOT NULL CHECK (quantity > 0),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 8. Workflow & Audit Triggers
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['subcontracts', 'measurement_sheets', 'payment_certificates', 'variations', 'stock_transfers']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_workflow_%I ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_workflow_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_doc_workflow()', t, t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY['subcontracts', 'payment_certificates', 'variations']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log()', t, t);
  END LOOP;
END $$;

-- 9. Project-Scoped RLS
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'subcontracts', 'measurement_sheets', 'payment_certificates', 'variations',
    'labor_allocations', 'equipment_usage', 'equipment_maintenance', 'stock_transfers'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%I_project_select" ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY "%I_project_select" ON public.%I FOR SELECT TO authenticated USING (public.is_project_member(project_id) OR public.has_permission(auth.uid(), ''projects'', ''view_all''))',
      t, t
    );
    EXECUTE format('DROP POLICY IF EXISTS "%I_project_insert" ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY "%I_project_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_project_member(project_id) OR public.has_permission(auth.uid(), ''projects'', ''manage''))',
      t, t
    );
    EXECUTE format('DROP POLICY IF EXISTS "%I_project_update" ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY "%I_project_update" ON public.%I FOR UPDATE TO authenticated USING (public.is_project_member(project_id) OR public.has_permission(auth.uid(), ''projects'', ''manage'')) WITH CHECK (public.is_project_member(project_id) OR public.has_permission(auth.uid(), ''projects'', ''manage''))',
      t, t
    );
  END LOOP;
END $$;
