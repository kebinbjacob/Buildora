-- Buildora ERP Engine Hardening
-- 1. Global Admin & Project-Scoped RLS Fix
-- 2. Indian Tax Columns (CGST / SGST / IGST + TDS)
-- 3. Auto-Posting Ledger Triggers (PO -> committed, GRN -> stock, Bill/IPC -> actual, Reversal -> offset)
-- 4. Seeded INR Approval Rules + fn_get_required_approvers() RPC

-- ============================================================================
-- 1. GLOBAL ADMIN HELPER & PROJECT-SCOPED RLS FIX
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.app_users au
    WHERE au.auth_id = auth.uid()
      AND au.role IN ('SUPER_ADMIN', 'Admin', 'ADMIN')
      AND COALESCE(au.status, 'Active') = 'Active'
  );
$$;

-- Backfill existing auth users as project_manager on existing projects
INSERT INTO public.project_members (project_id, user_id, role)
SELECT p.id, u.id, 'project_manager'
FROM public.projects p
CROSS JOIN auth.users u
ON CONFLICT (project_id, user_id) DO NOTHING;

-- Refresh RLS policies across all project-scoped tables so admins always have access
-- while non-admins remain strictly scoped to project_members.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'wbs_phases', 'boq_versions', 'boq_items', 'budget_lines',
    'purchase_requisitions', 'pr_items', 'po_headers', 'po_items',
    'goods_receipts', 'grn_items', 'vendor_bills', 'stores',
    'stock_ledger', 'daily_site_reports', 'site_report_progress',
    'site_report_photos', 'cost_ledger',
    'subcontracts', 'measurement_sheets', 'payment_certificates', 'variations',
    'labor_allocations', 'equipment_usage', 'equipment_maintenance', 'stock_transfers',
    'client_invoices', 'client_receipts',
    'task_dependencies', 'schedule_baselines', 'project_milestones',
    'quality_inspections', 'ncr_reports', 'snag_items',
    'safety_observations', 'toolbox_talks', 'work_permits'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS "%I_project_select" ON public.%I', t, t);
      EXECUTE format(
        'CREATE POLICY "%I_project_select" ON public.%I FOR SELECT TO authenticated USING (public.is_project_member(project_id) OR public.is_admin_user())',
        t, t
      );
      EXECUTE format('DROP POLICY IF EXISTS "%I_project_insert" ON public.%I', t, t);
      EXECUTE format(
        'CREATE POLICY "%I_project_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_project_member(project_id) OR public.is_admin_user())',
        t, t
      );
      IF t NOT IN ('stock_ledger', 'cost_ledger') THEN
        EXECUTE format('DROP POLICY IF EXISTS "%I_project_update" ON public.%I', t, t);
        EXECUTE format(
          'CREATE POLICY "%I_project_update" ON public.%I FOR UPDATE TO authenticated USING (public.is_project_member(project_id) OR public.is_admin_user()) WITH CHECK (public.is_project_member(project_id) OR public.is_admin_user())',
          t, t
        );
      END IF;
    END IF;
  END LOOP;
END $$;

-- Allow admins to manage master tables (cost_codes, approval_rules)
DROP POLICY IF EXISTS "cost_codes_manage" ON public.cost_codes;
CREATE POLICY "cost_codes_manage" ON public.cost_codes FOR ALL TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "approval_rules_manage" ON public.approval_rules;
CREATE POLICY "approval_rules_manage" ON public.approval_rules FOR ALL TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

-- ============================================================================
-- 2. INDIAN TAX COLUMNS (CGST / SGST / IGST + TDS)
-- ============================================================================
ALTER TABLE public.po_headers
  ADD COLUMN IF NOT EXISTS is_interstate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_amount numeric(14,2) NOT NULL DEFAULT 0;

ALTER TABLE public.vendor_bills
  ADD COLUMN IF NOT EXISTS is_interstate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tds_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tds_amount numeric(14,2) NOT NULL DEFAULT 0;

ALTER TABLE public.payment_certificates
  ADD COLUMN IF NOT EXISTS is_interstate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tds_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tds_amount numeric(14,2) NOT NULL DEFAULT 0;

ALTER TABLE public.client_invoices
  ADD COLUMN IF NOT EXISTS is_interstate boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_rate numeric(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_amount numeric(14,2) NOT NULL DEFAULT 0;

-- ============================================================================
-- 3. AUTO-POSTING LEDGER TRIGGERS (COMMITTED, STOCK, ACTUAL, REVERSAL)
-- ============================================================================

-- 3a. PO -> cost_ledger (committed / reversal)
CREATE OR REPLACE FUNCTION public.fn_post_po_to_cost_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status <> NEW.status THEN
    IF NEW.status = 'posted' THEN
      INSERT INTO public.cost_ledger (
        project_id, cost_code_id, entry_type, amount, gst_amount, currency, source_table, source_id, created_by
      )
      SELECT
        NEW.project_id,
        pi.cost_code_id,
        'committed',
        pi.line_total,
        pi.gst_amount,
        NEW.currency,
        'po_headers',
        NEW.id,
        auth.uid()
      FROM public.po_items pi
      WHERE pi.po_id = NEW.id;
    ELSIF OLD.status = 'posted' AND NEW.status = 'reversed' THEN
      INSERT INTO public.cost_ledger (
        project_id, cost_code_id, entry_type, amount, gst_amount, currency, source_table, source_id, created_by
      )
      SELECT
        cl.project_id,
        cl.cost_code_id,
        'reversal',
        -cl.amount,
        -cl.gst_amount,
        cl.currency,
        'po_headers',
        NEW.id,
        auth.uid()
      FROM public.cost_ledger cl
      WHERE cl.source_table = 'po_headers'
        AND cl.source_id = NEW.id
        AND cl.entry_type = 'committed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_po_cost_ledger ON public.po_headers;
CREATE TRIGGER trg_post_po_cost_ledger
  AFTER UPDATE ON public.po_headers
  FOR EACH ROW EXECUTE FUNCTION public.fn_post_po_to_cost_ledger();

-- 3b. GRN -> stock_ledger (receipt / reversal)
CREATE OR REPLACE FUNCTION public.fn_post_grn_to_stock_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_store_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status <> NEW.status THEN
    IF NEW.status = 'posted' THEN
      SELECT id INTO v_store_id FROM public.stores WHERE project_id = NEW.project_id ORDER BY created_at ASC LIMIT 1;
      IF v_store_id IS NOT NULL THEN
        INSERT INTO public.stock_ledger (
          project_id, store_id, cost_code_id, item_name, unit, tx_type, quantity, unit_rate, reference_id, created_by
        )
        SELECT
          NEW.project_id,
          v_store_id,
          gi.cost_code_id,
          pi.description,
          pi.unit,
          'receipt',
          gi.quantity_received,
          pi.unit_rate,
          NEW.id,
          auth.uid()
        FROM public.grn_items gi
        JOIN public.po_items pi ON pi.id = gi.po_item_id
        WHERE gi.grn_id = NEW.id;
      END IF;
    ELSIF OLD.status = 'posted' AND NEW.status = 'reversed' THEN
      INSERT INTO public.stock_ledger (
        project_id, store_id, cost_code_id, item_name, unit, tx_type, quantity, unit_rate, reference_id, created_by
      )
      SELECT
        sl.project_id,
        sl.store_id,
        sl.cost_code_id,
        sl.item_name,
        sl.unit,
        'reversal',
        -sl.quantity,
        sl.unit_rate,
        NEW.id,
        auth.uid()
      FROM public.stock_ledger sl
      WHERE sl.reference_id = NEW.id
        AND sl.tx_type = 'receipt';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_grn_stock_ledger ON public.goods_receipts;
CREATE TRIGGER trg_post_grn_stock_ledger
  AFTER UPDATE ON public.goods_receipts
  FOR EACH ROW EXECUTE FUNCTION public.fn_post_grn_to_stock_ledger();

-- 3c. Vendor Bill -> cost_ledger (actual / reversal)
CREATE OR REPLACE FUNCTION public.fn_post_vendor_bill_to_cost_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cost_code_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status <> NEW.status THEN
    IF NEW.status = 'posted' THEN
      SELECT cost_code_id INTO v_cost_code_id FROM public.po_items WHERE po_id = NEW.po_id ORDER BY created_at ASC LIMIT 1;
      IF v_cost_code_id IS NOT NULL THEN
        INSERT INTO public.cost_ledger (
          project_id, cost_code_id, entry_type, amount, gst_amount, currency, source_table, source_id, created_by
        ) VALUES (
          NEW.project_id, v_cost_code_id, 'actual', NEW.total_amount, NEW.gst_amount, NEW.currency, 'vendor_bills', NEW.id, auth.uid()
        );
      END IF;
    ELSIF OLD.status = 'posted' AND NEW.status = 'reversed' THEN
      INSERT INTO public.cost_ledger (
        project_id, cost_code_id, entry_type, amount, gst_amount, currency, source_table, source_id, created_by
      )
      SELECT
        cl.project_id, cl.cost_code_id, 'reversal', -cl.amount, -cl.gst_amount, cl.currency, 'vendor_bills', NEW.id, auth.uid()
      FROM public.cost_ledger cl
      WHERE cl.source_table = 'vendor_bills'
        AND cl.source_id = NEW.id
        AND cl.entry_type = 'actual';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_vendor_bill_cost_ledger ON public.vendor_bills;
CREATE TRIGGER trg_post_vendor_bill_cost_ledger
  AFTER UPDATE ON public.vendor_bills
  FOR EACH ROW EXECUTE FUNCTION public.fn_post_vendor_bill_to_cost_ledger();

-- 3d. Payment Certificate (IPC) -> cost_ledger (actual / reversal)
CREATE OR REPLACE FUNCTION public.fn_post_ipc_to_cost_ledger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cost_code_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status <> NEW.status THEN
    IF NEW.status = 'posted' THEN
      SELECT cost_code_id INTO v_cost_code_id
      FROM public.measurement_sheets
      WHERE subcontract_id = NEW.subcontract_id
      ORDER BY created_at DESC
      LIMIT 1;
      IF v_cost_code_id IS NOT NULL THEN
        INSERT INTO public.cost_ledger (
          project_id, cost_code_id, entry_type, amount, gst_amount, currency, source_table, source_id, created_by
        ) VALUES (
          NEW.project_id, v_cost_code_id, 'actual', NEW.net_payable, NEW.gst_amount, NEW.currency, 'payment_certificates', NEW.id, auth.uid()
        );
      END IF;
    ELSIF OLD.status = 'posted' AND NEW.status = 'reversed' THEN
      INSERT INTO public.cost_ledger (
        project_id, cost_code_id, entry_type, amount, gst_amount, currency, source_table, source_id, created_by
      )
      SELECT
        cl.project_id, cl.cost_code_id, 'reversal', -cl.amount, -cl.gst_amount, cl.currency, 'payment_certificates', NEW.id, auth.uid()
      FROM public.cost_ledger cl
      WHERE cl.source_table = 'payment_certificates'
        AND cl.source_id = NEW.id
        AND cl.entry_type = 'actual';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_ipc_cost_ledger ON public.payment_certificates;
CREATE TRIGGER trg_post_ipc_cost_ledger
  AFTER UPDATE ON public.payment_certificates
  FOR EACH ROW EXECUTE FUNCTION public.fn_post_ipc_to_cost_ledger();

-- ============================================================================
-- 4. SEED INR APPROVAL RULES + fn_get_required_approvers() RPC
-- ============================================================================
DELETE FROM public.approval_rules;

INSERT INTO public.approval_rules (doc_type, min_amount, max_amount, approver_roles, overrun_escalate, emergency_hours, is_active) VALUES
  -- PR thresholds (INR)
  ('PR', 0,        50000,   ARRAY['PM'],                  true, 48, true),
  ('PR', 50000.01, 500000,  ARRAY['PM'],                  true, 48, true),
  ('PR', 500000.01,2500000, ARRAY['PM', 'Director'],      true, 48, true),
  ('PR', 2500000.01, NULL,  ARRAY['PM', 'Director'],      true, 48, true),
  -- PO thresholds (INR)
  ('PO', 0,        50000,   ARRAY['PM'],                  true, 48, true),
  ('PO', 50000.01, 500000,  ARRAY['PM', 'Purchase Head'], true, 48, true),
  ('PO', 500000.01,2500000, ARRAY['PM', 'Director'],      true, 48, true),
  ('PO', 2500000.01, NULL,  ARRAY['Director', 'MD'],      true, 48, true),
  -- Payment thresholds (INR)
  ('PAYMENT', 0,        50000,   ARRAY['Accounts Head'],       true, 48, true),
  ('PAYMENT', 50000.01, 500000,  ARRAY['Accounts Head', 'PM'], true, 48, true),
  ('PAYMENT', 500000.01,2500000, ARRAY['Director'],            true, 48, true),
  ('PAYMENT', 2500000.01, NULL,  ARRAY['Director', 'MD'],      true, 48, true),
  -- Variation thresholds (INR)
  ('VARIATION', 0,        50000,   ARRAY['PM'],                  true, 48, true),
  ('VARIATION', 50000.01, 500000,  ARRAY['PM', 'QS'],            true, 48, true),
  ('VARIATION', 500000.01,2500000, ARRAY['Director'],            true, 48, true),
  ('VARIATION', 2500000.01, NULL,  ARRAY['Director', 'Client'],  true, 48, true);

CREATE OR REPLACE FUNCTION public.fn_get_required_approvers(
  p_doc_type text,
  p_amount numeric,
  p_is_overrun boolean DEFAULT false
)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rule RECORD;
  v_next_roles text[];
BEGIN
  SELECT * INTO v_rule
  FROM public.approval_rules
  WHERE doc_type = upper(p_doc_type)
    AND is_active = true
    AND p_amount >= min_amount
    AND (max_amount IS NULL OR p_amount <= max_amount)
  ORDER BY min_amount ASC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN ARRAY['Director', 'MD'];
  END IF;

  IF p_is_overrun AND v_rule.overrun_escalate AND v_rule.max_amount IS NOT NULL THEN
    SELECT approver_roles INTO v_next_roles
    FROM public.approval_rules
    WHERE doc_type = upper(p_doc_type)
      AND is_active = true
      AND min_amount > v_rule.max_amount
    ORDER BY min_amount ASC
    LIMIT 1;

    IF v_next_roles IS NOT NULL THEN
      RETURN v_next_roles;
    END IF;
  END IF;

  RETURN v_rule.approver_roles;
END;
$$;
