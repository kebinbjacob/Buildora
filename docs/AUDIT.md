# `src/app` Folder Audit (Phase 0, Task a)

Every entry below is **CONFIRMED** from static inspection of `src/app/**/page.tsx`, `src/app/**/route.ts`, `src/lib/services/*.ts`, and `src/**/*.test.*`.

| Folder / Route | Status | Tables Read & Written | Services Used | Existing Tests |
| :--- | :--- | :--- | :--- | :--- |
| `/` (`src/app/page.tsx`) | Functional | **R:** `employees`, `projects`, `materials`, `clients`, `equipment`, `leave_requests`, `expenses`, `site_reports` | `dashboardService` | `src/app/page.test.tsx` |
| `admin/documents` | Functional | **R/W:** `company_documents` | `companyDocumentService` | None |
| `api/admin/users` | Functional | **R/W:** `app_users`, `employees`, `roles` | None (direct Supabase) | None |
| `api/ai/chat` | Functional | Delegates to `processAIQuery` (`@/lib/ai/aiEngine`) | None (uses `aiEngine`) | None |
| `api/employees` | Functional | **R/W:** `employees` | None (direct Supabase) | None |
| `attendance` | Functional | **R/W:** `employees`, `attendance`, `attendance_audit_log` | `attendanceService` | `src/app/attendance/page.test.tsx` |
| `attendance/corrections` | Functional | **R/W:** `employees`, `attendance`, `attendance_audit_log` | `employeeService`, `attendanceService` | `src/app/attendance/corrections/page.test.tsx` |
| `attendance/reports` | Functional | **R:** `employees`, `attendance`, `attendance_audit_log` | `employeeService`, `attendanceService` | `src/app/attendance/reports/page.test.tsx` |
| `attendance/timesheets` | Functional | **R/W:** `employees`, `attendance`, `attendance_audit_log` | `employeeService`, `attendanceService` | `src/app/attendance/timesheets/page.test.tsx` |
| `clients` | Functional | **R/W:** `clients` | `crmService` | `src/app/clients/page.test.tsx` |
| `contractors` | Functional | **R/W:** `contractors` | `crmService` | `src/app/contractors/page.test.tsx` |
| `create` | Functional | **R/W:** `employees`, `departments`, `job_roles`, `projects`, `tasks` | `employeeService`, `hierarchyService`, `projectService` | `src/app/create/page.test.tsx` |
| `documents` | Functional | **R/W:** `employees`, `hr_documents` | `employeeService`, `documentService` | None |
| `employees` | Functional | **R/W:** `employees`, `departments`, `job_roles` | `employeeService`, `hierarchyService` | `src/app/employees/page.test.tsx` |
| `employees/new` | Wrapper | Re-exports `src/app/create/page.tsx` | (via `create/page.tsx`) | `src/app/employees/new/page.test.tsx` |
| `employees/[id]` | Functional | **R:** `employees`, `attendance`, `attendance_audit_log` | `employeeService`, `attendanceService` (+ direct `attendance`) | None |
| `equipment` | Functional | **R/W:** `equipment`, `projects` | `resourceService`, `projectService` | `src/app/equipment/page.test.tsx` |
| `expenses` | Functional | **R/W:** `expenses`, `receipts`, `projects`, `employees` | `financeService`, `projectService`, `employeeService` | `src/app/expenses/page.test.tsx` |
| `leave` | Functional | **R/W:** `leave_requests`, `employees`, `leave_balances`, `approval_workflows` | `leaveService`, `leaveBalancesService`, `approvalService` | `src/app/leave/page.test.tsx` |
| `leave/apply` | Functional | **R/W:** `leave_requests`, `employees`, `leave_balances` | `leaveService`, `leaveBalancesService` | None |
| `leave/balances` | Functional | **R/W:** `leave_balances`, `employees` | `leaveBalancesService`, `employeeService` | `src/app/leave/balances/page.test.tsx` |
| `login` | Functional | Supabase Auth (no direct table `.from()` in `page.tsx`) | None | `src/__tests__/ui/login.test.tsx` |
| `materials` | Functional | **R/W:** `materials` | `resourceService` | `src/app/materials/page.test.tsx` |
| `payroll` | Functional | **R/W:** `employees`, `payroll_runs`, `attendance` | `payrollService` | `src/app/payroll/page.test.tsx` |
| `procurement` | Functional | **R/W:** `purchase_orders`, `materials`, `equipment`, `vendors`, `projects`, `company_settings` | `resourceService`, `crmService`, `projectService`, `settingsService` | `src/app/procurement/page.test.tsx` |
| `profile` | Functional | **R/W:** `employees`, `app_users`, `avatars` (storage) | None (direct Supabase) | None |
| `projects` | Functional | **R/W:** `projects`, `tasks`, `employees`, `clients` | `projectService`, `employeeService`, `crmService` | `src/app/projects/page.test.tsx` |
| `projects/new` | Functional | **R/W:** `projects`, `clients`, `employees` | `projectService`, `crmService`, `employeeService` | `src/app/projects/new/page.test.tsx` |
| `projects/[id]` | Functional | **R/W:** `projects`, `tasks`, `clients` | `projectService`, `crmService` | None |
| `reports/site` | Functional | **R/W:** `site_reports`, `projects`, `employees` | `operationsService`, `projectService`, `employeeService` | `src/app/reports/site/page.test.tsx` |
| `safety` | Functional | **R/W:** `safety_incidents`, `projects`, `employees` | `operationsService`, `projectService`, `employeeService` | `src/app/safety/page.test.tsx` |
| `settings` | Functional | **R/W:** `company_settings` | `settingsService` | `src/app/settings/page.test.tsx` |
| `settings/approvals` | Functional | **R/W:** `approval_workflows`, `departments`, `job_roles`, `employees` | `approvalService`, `hierarchyService`, `employeeService` | None |
| `settings/hierarchy` | Functional | **R/W:** `departments`, `job_roles`, `role_permissions` | `hierarchyService` | None |
| `settings/preferences` | **Stub** | None (static UI, non-functional Save button) | None | `src/app/settings/preferences/page.test.tsx` |
| `settings/roles` | **Stub** | None (hardcoded `data` array, non-functional `+ Create Role` button) | None | `src/app/settings/roles/page.test.tsx` |
| `settings/users` | Functional | **R/W:** `app_users`, `employees`, `departments`, `job_roles` | `userService`, `employeeService`, `hierarchyService` | `src/app/settings/users/page.test.tsx` |
| `shifts` | Functional | **R/W:** `shifts`, `employee_shifts`, `employees` | `shiftService`, `employeeService` | None |
| `shifts/schedules` | Functional | **R/W:** `shifts`, `employee_shifts`, `employees` | `shiftService`, `employeeService` | `src/app/shifts/schedules/page.test.tsx` |
| `tasks` | Functional | **R/W:** `tasks`, `projects`, `employees` | `taskService`, `projectService`, `employeeService` | `src/app/tasks/page.test.tsx` |
| `tasks/board` | Functional | **R/W:** `tasks`, `projects`, `employees` | `taskService`, `projectService`, `employeeService` | `src/app/tasks/board/page.test.tsx` |
| `vendors` | Functional | **R/W:** `vendors` | `crmService` | `src/app/vendors/page.test.tsx` |
| `__tests__` | Test suite | N/A (contains `empirical_adversarial.test.tsx`) | N/A | `src/app/__tests__/empirical_adversarial.test.tsx` |
