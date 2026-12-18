# Buildora Construction ERP — Current Development Status

**Last Updated:** 2026-12-18  
**Repository:** `https://github.com/kebinbjacob/Buildora.git` (`main`)  
**Stack:** Next.js 16 (App Router), React 19, TypeScript, Supabase (PostgreSQL + RLS), CSS Modules, Recharts, `@google/generative-ai`, Vitest.

---

## 1. Completed Phases & Migrations (Live in Supabase `chgsradpytamohrndmrf`)

- **Phase 0 (Audit & Foundation)**
  - [AUDIT.md](file:///d:/CIVIL-ERP/docs/AUDIT.md): Full audit of all 42 `src/app` routes/pages.
  - [SCHEMA_BASELINE.md](file:///d:/CIVIL-ERP/docs/SCHEMA_BASELINE.md): Baseline of 30 tables, FKs, RLS, functions, triggers.
  - [ROLE_PERMISSION_MATRIX.md](file:///d:/CIVIL-ERP/docs/ROLE_PERMISSION_MATRIX.md): Construction-ERP permissions mapped to `roles` / `role_permissions`.
  - Migrations: `20261215000001_baseline_schema.sql`, `20261215000002_foundation_rls_audit.sql` (`project_members`, `is_project_member()`, append-only `audit_log`).
  - CI workflow: `.github/workflows/ci.yml` (`lint`, `tsc --noEmit`, `vitest run`).
- **Phase 1 (MVP Cost-Control Core — INR / GST)**
  - Migration: `20261216000001_phase1_cost_control_core.sql` (`wbs_phases`, 3-level `cost_codes`, `approval_rules`, `boq_versions`, `boq_items`, `budget_lines`, `purchase_requisitions`, `po_headers`, `goods_receipts`, `vendor_bills`, `stores`, `stock_ledger`, `daily_site_reports`, `cost_ledger`, `v_cost_vs_budget`, `fn_enforce_doc_workflow()`).
  - Services: `boqService.ts`, `costControlService.ts`, `currency.ts` (`formatINR`).
  - UI: `/boq` (BOQ preparation, CSV import validation, budget derivation), `/cost-control` (Cost vs Budget in `₹`), `/projects/new` (`contract_type`, `contract_value`, `retention_pct`, `INR`).
- **Phase 2 (Subcontracts, Labor, Equipment & Stock Transfers)**
  - Migration: `20261216000002_phase2_subcontracts_labor_equipment.sql` (`subcontracts`, `measurement_sheets`, `payment_certificates`, `variations`, `labor_allocations`, `equipment_usage`, `equipment_maintenance`, `stock_transfers`).
  - Service: `phase2Service.ts` (`computePaymentCertificate`).
- **Phase 3 (Client Billing, Retention, Receivables & Margin)**
  - Migration: `20261216000003_phase3_client_billing_cashflow.sql` (`client_invoices`, `client_receipts`, `v_receivables_aging`, `v_project_margin`).
  - Service: `phase3Service.ts` (`computeClientInvoice`, `computeProjectMargin`).
- **Phase 4 (Planning, Quality & Safety)**
  - Migration: `20261216000004_phase4_planning_quality_safety.sql` (`task_dependencies`, `schedule_baselines`, `project_milestones`, `quality_inspections`, `ncr_reports`, `snag_items`, `safety_observations`, `toolbox_talks`, `work_permits`).
- **Phase 5 (Accounting Export & Auth/UI Hardening)**
  - `exportCostLedgerCsv()` in `costControlService.ts`.
  - `AppShell.tsx` auth guard (redirects unauthenticated users to `/login`; removed `devAdmin` auto-login).
  - `payroll/page.tsx` formatted in `₹` (`en-IN`).

---

## 2. Verification Status

- `npx tsc --noEmit`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, 267 deferred warnings)
- Buildora Vitest suites (`projectRls`, `phase1CostControl`, `phase2Subcontracts`, `phase3Billing`, `Sidebar`): **PASS** (5/5 files, 11/11 tests)

---

## 3. Pending / Next Steps

- Build UI pages for **Phase 2–4** modules (Subcontracts/IPC, Client Billing, Planning/Gantt, Quality/NCR, Safety Permits).
- Fix or retire the 12 remaining legacy Sandune page tests (`employees/page.test.tsx`, `settings/users/page.test.tsx`, `empirical_adversarial.test.tsx`).
- Set `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` for `chgsradpytamohrndmrf` to enable `/api/employees` and `/api/admin/users`.
