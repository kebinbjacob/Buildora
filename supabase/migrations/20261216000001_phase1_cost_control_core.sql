-- Phase 1: MVP Cost-Control Core
-- India / INR / GST per line | 3-level cost codes | unit_rate, lump_sum, cost_plus
-- Status workflow: draft -> submitted -> approved -> posted -> cancelled | reversed
-- Segregation of duties & immutability enforced in DB

-- 1. Extend projects with contract & currency fields
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS contract_type text NOT NULL DEFAULT 'unit_rate' CHECK (contract_type IN ('unit_rate', 'lump_sum', 'cost_plus')),
  ADD COLUMN IF NOT EXISTS contract_value numeric(14,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retention_pct numeric(5,2) DEFAULT 0 CHECK (retention_pct BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'INR';

-- 2. WBS / Phases (project-scoped)
CREATE TABLE IF NOT EXISTS public.wbs_phases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  parent_id uuid REFERENCES public.wbs_phases(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  UNIQUE (project_id, code)
);

-- 3. Company-wide 3-level Cost Codes (group.work_type.item)
CREATE TABLE IF NOT EXISTS public.cost_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE, -- e.g. 01.02.003
  group_code text NOT NULL,
  work_type_code text NOT NULL,
  item_code text NOT NULL,
  name text NOT NULL,
  cost_type text NOT NULL CHECK (cost_type IN ('material', 'labor', 'subcontract', 'equipment', 'overhead')),
  external_code text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 4. Approval Rules (INR thresholds, editable by Super Admin with audit trail)
CREATE TABLE IF NOT EXISTS public.approval_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type text NOT NULL CHECK (doc_type IN ('PR', 'PO', 'PAYMENT', 'VARIATION')),
  min_amount numeric(14,2) NOT NULL DEFAULT 0,
  max_amount numeric(14,2), -- NULL means unbounded
  approver_roles text[] NOT NULL,
  overrun_escalate boolean NOT NULL DEFAULT true,
  emergency_hours integer DEFAULT 48,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 5. Shared DB Trigger: Status Workflow + Posted Immutability + Segregation of Duties
CREATE OR REPLACE FUNCTION public.fn_enforce_doc_workflow()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Posted documents are immutable (only reversal/cancellation allowed via explicit status change to 'reversed')
    IF OLD.status = 'posted' AND NEW.status <> 'reversed' THEN
      RAISE EXCEPTION 'Posted documents are immutable and cannot be edited';
    END IF;

    -- Valid status transitions
    IF OLD.status <> NEW.status THEN
      IF OLD.status = 'draft' AND NEW.status NOT IN ('submitted', 'cancelled') THEN
        RAISE EXCEPTION 'Invalid transition from draft to %', NEW.status;
      ELSIF OLD.status = 'submitted' AND NEW.status NOT IN ('approved', 'draft', 'cancelled') THEN
        RAISE EXCEPTION 'Invalid transition from submitted to %', NEW.status;
      ELSIF OLD.status = 'approved' AND NEW.status NOT IN ('posted', 'cancelled') THEN
        RAISE EXCEPTION 'Invalid transition from approved to %', NEW.status;
      ELSIF OLD.status IN ('cancelled', 'reversed') THEN
        RAISE EXCEPTION 'Cannot transition from terminal status %', OLD.status;
      END IF;
    END IF;

    -- Segregation of duties: creator/requester cannot approve
    IF NEW.status = 'approved' AND OLD.status <> 'approved' THEN
      IF NEW.approved_by IS NULL THEN
        NEW.approved_by := auth.uid();
      END IF;
      IF NEW.created_by IS NOT NULL AND NEW.approved_by = NEW.created_by THEN
        RAISE EXCEPTION 'Segregation of duties violation: creator cannot approve own document';
      END IF;
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 6. BOQ Versions & Items + Budget Baseline
CREATE TABLE IF NOT EXISTS public.boq_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  version_no integer NOT NULL DEFAULT 1,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  UNIQUE (project_id, version_no)
);

CREATE TABLE IF NOT EXISTS public.boq_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  boq_version_id uuid NOT NULL REFERENCES public.boq_versions(id) ON DELETE CASCADE,
  wbs_phase_id uuid REFERENCES public.wbs_phases(id) ON DELETE SET NULL,
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  item_code text NOT NULL,
  description text NOT NULL,
  unit text NOT NULL,
  quantity numeric(14,3) NOT NULL DEFAULT 0,
  unit_rate numeric(14,2) NOT NULL DEFAULT 0,
  gst_rate numeric(5,2) NOT NULL DEFAULT 0,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.budget_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  boq_version_id uuid REFERENCES public.boq_versions(id) ON DELETE SET NULL,
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  budget_amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  UNIQUE (project_id, cost_code_id)
);

-- 7. Procurement: PR -> Quotations -> PO -> GRN -> Vendor Bill (3-way match)
CREATE TABLE IF NOT EXISTS public.purchase_requisitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  pr_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  is_emergency boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.pr_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  pr_id uuid NOT NULL REFERENCES public.purchase_requisitions(id) ON DELETE CASCADE,
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  description text NOT NULL,
  unit text NOT NULL,
  quantity numeric(14,3) NOT NULL DEFAULT 0,
  estimated_rate numeric(14,2) NOT NULL DEFAULT 0,
  gst_rate numeric(5,2) NOT NULL DEFAULT 0,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  line_total numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.po_headers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  pr_id uuid REFERENCES public.purchase_requisitions(id) ON DELETE SET NULL,
  vendor_id uuid REFERENCES public.vendors(id),
  po_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  is_emergency boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.po_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.po_headers(id) ON DELETE CASCADE,
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  description text NOT NULL,
  unit text NOT NULL,
  quantity numeric(14,3) NOT NULL DEFAULT 0,
  unit_rate numeric(14,2) NOT NULL DEFAULT 0,
  gst_rate numeric(5,2) NOT NULL DEFAULT 0,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  line_total numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.goods_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.po_headers(id),
  grn_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  received_date date NOT NULL DEFAULT CURRENT_DATE,
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.grn_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  grn_id uuid NOT NULL REFERENCES public.goods_receipts(id) ON DELETE CASCADE,
  po_item_id uuid NOT NULL REFERENCES public.po_items(id),
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  quantity_received numeric(14,3) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.vendor_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  po_id uuid NOT NULL REFERENCES public.po_headers(id),
  grn_id uuid REFERENCES public.goods_receipts(id),
  bill_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 8. Inventory: Stores & Append-Only Stock Ledger
CREATE TABLE IF NOT EXISTS public.stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  location text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.stock_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id),
  cost_code_id uuid REFERENCES public.cost_codes(id),
  item_name text NOT NULL,
  unit text NOT NULL,
  tx_type text NOT NULL CHECK (tx_type IN ('receipt', 'issue', 'reversal')),
  quantity numeric(14,3) NOT NULL,
  unit_rate numeric(14,2) NOT NULL DEFAULT 0,
  reference_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);
REVOKE UPDATE, DELETE ON public.stock_ledger FROM authenticated, anon;

-- 9. Site Reports (Progress against BOQ/WBS + Photos)
CREATE TABLE IF NOT EXISTS public.daily_site_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  report_date date NOT NULL DEFAULT CURRENT_DATE,
  weather text,
  summary text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.site_report_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  site_report_id uuid NOT NULL REFERENCES public.daily_site_reports(id) ON DELETE CASCADE,
  boq_item_id uuid REFERENCES public.boq_items(id),
  wbs_phase_id uuid REFERENCES public.wbs_phases(id),
  quantity_done numeric(14,3) NOT NULL DEFAULT 0,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.site_report_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  site_report_id uuid NOT NULL REFERENCES public.daily_site_reports(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  caption text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- 10. Append-Only Cost Ledger & Cost vs Budget View
CREATE TABLE IF NOT EXISTS public.cost_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  cost_code_id uuid NOT NULL REFERENCES public.cost_codes(id),
  entry_type text NOT NULL CHECK (entry_type IN ('committed', 'actual', 'reversal')),
  amount numeric(14,2) NOT NULL,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  source_table text NOT NULL,
  source_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);
REVOKE UPDATE, DELETE ON public.cost_ledger FROM authenticated, anon;

CREATE OR REPLACE VIEW public.v_cost_vs_budget AS
SELECT
  b.project_id,
  b.cost_code_id,
  cc.code AS cost_code,
  cc.name AS cost_code_name,
  b.budget_amount,
  COALESCE(SUM(CASE WHEN cl.entry_type = 'committed' THEN cl.amount ELSE 0 END), 0) AS committed_amount,
  COALESCE(SUM(CASE WHEN cl.entry_type = 'actual' THEN cl.amount ELSE 0 END), 0) AS actual_amount,
  b.budget_amount - COALESCE(SUM(CASE WHEN cl.entry_type = 'actual' THEN cl.amount ELSE 0 END), 0) AS variance_amount
FROM public.budget_lines b
JOIN public.cost_codes cc ON cc.id = b.cost_code_id
LEFT JOIN public.cost_ledger cl ON cl.project_id = b.project_id AND cl.cost_code_id = b.cost_code_id
GROUP BY b.project_id, b.cost_code_id, cc.code, cc.name, b.budget_amount;

-- 11. Attach workflow & audit triggers
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['boq_versions', 'purchase_requisitions', 'po_headers', 'goods_receipts', 'vendor_bills', 'daily_site_reports']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_workflow_%I ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_workflow_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_doc_workflow()', t, t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY['approval_rules', 'boq_versions', 'po_headers', 'vendor_bills']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log()', t, t);
  END LOOP;
END $$;

-- 12. Enable RLS & Project-Scoped Policies on all Phase 1 tables
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'wbs_phases', 'boq_versions', 'boq_items', 'budget_lines',
    'purchase_requisitions', 'pr_items', 'po_headers', 'po_items',
    'goods_receipts', 'grn_items', 'vendor_bills', 'stores',
    'stock_ledger', 'daily_site_reports', 'site_report_progress',
    'site_report_photos', 'cost_ledger'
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
    IF t NOT IN ('stock_ledger', 'cost_ledger') THEN
      EXECUTE format('DROP POLICY IF EXISTS "%I_project_update" ON public.%I', t, t);
      EXECUTE format(
        'CREATE POLICY "%I_project_update" ON public.%I FOR UPDATE TO authenticated USING (public.is_project_member(project_id) OR public.has_permission(auth.uid(), ''projects'', ''manage'')) WITH CHECK (public.is_project_member(project_id) OR public.has_permission(auth.uid(), ''projects'', ''manage''))',
        t, t
      );
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.cost_codes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "cost_codes_select" ON public.cost_codes;
CREATE POLICY "cost_codes_select" ON public.cost_codes FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "cost_codes_manage" ON public.cost_codes;
CREATE POLICY "cost_codes_manage" ON public.cost_codes FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'settings', 'manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'settings', 'manage'));

ALTER TABLE public.approval_rules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "approval_rules_select" ON public.approval_rules;
CREATE POLICY "approval_rules_select" ON public.approval_rules FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "approval_rules_manage" ON public.approval_rules;
CREATE POLICY "approval_rules_manage" ON public.approval_rules FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'settings', 'manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'settings', 'manage'));
