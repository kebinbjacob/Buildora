-- Phase 3: Client Billing, Retention Receivable, Receipts, Receivables Aging, Project Margin

CREATE TABLE IF NOT EXISTS public.client_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id),
  invoice_number text NOT NULL UNIQUE,
  billing_type text NOT NULL DEFAULT 'progress' CHECK (billing_type IN ('progress', 'milestone', 'cost_plus')),
  gross_amount numeric(14,2) NOT NULL DEFAULT 0,
  retention_pct numeric(5,2) NOT NULL DEFAULT 5.00 CHECK (retention_pct BETWEEN 0 AND 100),
  retention_amount numeric(14,2) NOT NULL DEFAULT 0,
  gst_rate numeric(5,2) NOT NULL DEFAULT 18.00,
  gst_amount numeric(14,2) NOT NULL DEFAULT 0,
  net_receivable numeric(14,2) NOT NULL DEFAULT 0,
  due_date date NOT NULL DEFAULT (CURRENT_DATE + 30),
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'posted', 'cancelled', 'reversed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE TABLE IF NOT EXISTS public.client_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.client_invoices(id) ON DELETE CASCADE,
  receipt_date date NOT NULL DEFAULT CURRENT_DATE,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  payment_mode text NOT NULL DEFAULT 'NEFT',
  reference_no text,
  currency text NOT NULL DEFAULT 'INR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

CREATE OR REPLACE VIEW public.v_receivables_aging AS
SELECT
  ci.id AS invoice_id,
  ci.project_id,
  ci.invoice_number,
  ci.net_receivable,
  COALESCE(SUM(cr.amount), 0) AS received_amount,
  ci.net_receivable - COALESCE(SUM(cr.amount), 0) AS balance_due,
  ci.due_date,
  GREATEST(0, CURRENT_DATE - ci.due_date) AS days_overdue
FROM public.client_invoices ci
LEFT JOIN public.client_receipts cr ON cr.invoice_id = ci.id
WHERE ci.status = 'posted'
GROUP BY ci.id, ci.project_id, ci.invoice_number, ci.net_receivable, ci.due_date;

CREATE OR REPLACE VIEW public.v_project_margin AS
SELECT
  p.id AS project_id,
  p.name AS project_name,
  COALESCE((SELECT SUM(net_receivable) FROM public.client_invoices ci WHERE ci.project_id = p.id AND ci.status = 'posted'), 0) AS total_billed,
  COALESCE((SELECT SUM(amount) FROM public.cost_ledger cl WHERE cl.project_id = p.id AND cl.entry_type = 'actual'), 0) AS total_actual_cost
FROM public.projects p;

DROP TRIGGER IF EXISTS trg_workflow_client_invoices ON public.client_invoices;
CREATE TRIGGER trg_workflow_client_invoices
  BEFORE UPDATE ON public.client_invoices
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_doc_workflow();

DROP TRIGGER IF EXISTS trg_audit_client_invoices ON public.client_invoices;
CREATE TRIGGER trg_audit_client_invoices
  AFTER INSERT OR UPDATE OR DELETE ON public.client_invoices
  FOR EACH ROW EXECUTE FUNCTION public.fn_audit_log();

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['client_invoices', 'client_receipts']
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
