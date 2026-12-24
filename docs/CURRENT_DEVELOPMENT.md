# Buildora Construction ERP — Current Development Status

**By AppMatix Solutions**  
**Last Updated:** 2026-12-24  
**Repository:** `https://github.com/kebinbjacob/Buildora.git` (`main`)  
**Stack:** Next.js 16 (App Router), React 19, TypeScript, Supabase (PostgreSQL + RLS), CSS Modules, Recharts, Three.js (3D Login), `lucide-react`, `@google/generative-ai`, Vitest.

---

## 1. Completed Phases & Migrations (Live in Supabase `chgsradpytamohrndmrf`)

- **Phase 0 (Audit & Foundation)**
  - `docs/AUDIT.md`, `docs/SCHEMA_BASELINE.md`, `docs/ROLE_PERMISSION_MATRIX.md`.
  - Migrations: `20261215000001_baseline_schema.sql`, `20261215000002_foundation_rls_audit.sql` (`project_members`, `is_project_member()`, append-only `audit_log`), `20261216000005_fix_role_permissions_grants.sql`.
  - CI workflow: `.github/workflows/ci.yml` (`lint`, `tsc --noEmit`, `vitest run`).
- **Phase 1 (MVP Cost-Control Core — INR / GST)**
  - Migration: `20261216000001_phase1_cost_control_core.sql`.
  - Services: `boqService.ts`, `costControlService.ts` (including centralized `canViewRatesForRole()`), `currency.ts` (`formatINR`).
  - UI: `/boq`, `/cost-control`, `/projects/new` (`contract_type`, `contract_value`, `retention_pct`, `INR`).
- **Phase 2 (Subcontracts, Labor, Equipment & Stock Transfers)**
  - Migration: `20261216000002_phase2_subcontracts_labor_equipment.sql`.
  - Service & UI: `phase2Service.ts`, `/subcontracts` (IPC calculator with retention + GST + `view_rates`).
- **Phase 3 (Client Billing, Retention, Receivables & Margin)**
  - Migration: `20261216000003_phase3_client_billing_cashflow.sql`.
  - Service & UI: `phase3Service.ts`, `/billing` (RA/Milestone invoice generator, CGST/SGST vs IGST split, receipts, printable GST Tax Invoice, Tally Prime XML & GST CSV export, `v_receivables_aging`, `v_project_margin`).
- **Phase 4 (Planning, Quality & Safety)**
  - Migration: `20261216000004_phase4_planning_quality_safety.sql`.
  - UI: `/planning` (Milestones & Quality NCRs).
- **ERP Engine Hardening (`20261220000001_erp_engine_hardening.sql`)**
  - Global `is_admin_user()` RLS fix across all 37 project-scoped tables + `project_members` backfill.
  - CGST/SGST/IGST & TDS columns; auto-posting ledger triggers (`PO -> committed`, `GRN -> stock_ledger`, `Bill/IPC -> actual`, `reversed -> offset`).
  - Seeded INR `approval_rules` (`PR`, `PO`, `PAYMENT`, `VARIATION`) + `fn_get_required_approvers()` RPC + audited `/settings/approvals` editor (`ApprovalRulesPanel.tsx`).
  - `taxAndApprovalService.ts` & `tallyExport.ts`.

---

## 2. Fine-Tuning Tracks Completed

- **Brand & 3D Login**: Integrated `BuildoraLogo` SVG tower-"B" mark (`public/buildora-logo.svg`), **by AppMatix Solutions** attribution, and merged with the interactive Three.js 3D login scene.
- **UI Redesign Stage 1**: Architectural dark slate (`#0b1120`) + Construction Amber (`#f59e0b`) tokens, `lucide-react` icons, `PageHeader`, `KpiCard`, `StatusBadge`, upgraded `Card`/`Table`/`Sidebar`/`Navbar`.
- **Track A (Security & Data Integrity)**: Caller JWT wired through `/api/ai/chat` → `aiEngine.ts` → `liveDataServices.ts` (`getScopedClient()`). Centralized `canViewRatesForRole()` applied to `/boq`, `/cost-control`, `/subcontracts`.
- **Track B (UI Consistency & Completeness)**: Executive Dashboard (`/`) upgraded with live INR KPIs (`v_project_margin`, `v_receivables_aging`), Buildora amber AI trigger button, wired `/settings/preferences` and `/settings/roles` to Supabase.
- **Full INR Localization**: Converted all `OMR`, `USD ($)`, `en-OM`, and `en-US` references across 23 files to `INR` / `₹` / `en-IN`.
- **Speed Optimizations**: 60s in-memory cache for `getRolePermissions()`, deduplicated `boq_items` fetch on `/boq`.

---

## 3. Verification Status

- `npx tsc --noEmit`: **PASS** (0 errors)
- `npm run lint`: **PASS** (0 errors, deferred warnings)
- Buildora Vitest suites (`projectRls`, `phase1CostControl`, `phase2Subcontracts`, `phase3Billing`, `erpEngineHardening`, `Sidebar`): **PASS** (6/6 files, 16/16 tests)

---

## 4. Remaining Follow-Ups

- Retire or rewrite the 3 legacy Sandune UI test files (`employees/page.test.tsx`, `settings/users/page.test.tsx`, `empirical_adversarial.test.tsx`) whose mocks/assertions predate the Buildora schema & auth model.
- Split `src/app/procurement/page.tsx` (592 lines) to cut cold dev compile time (`19.6s`).
- Set `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` for `chgsradpytamohrndmrf` to enable `/api/employees` and `/api/admin/users`.
- Confirm `20261220000001_erp_engine_hardening.sql` is applied in Supabase SQL Editor.
