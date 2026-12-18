# Database Schema Baseline (Phase 0, Task b)

**CONFIRMED** from static analysis of all 24 `.sql` scripts in `supabase/`.
Note: If a live schema export is provided later, we will reconcile against it and list differences.

## Summary
- **Tables:** 30
- **RLS Enabled Tables:** 28
- **RLS Policies Defined (cumulative across scripts):** 127
- **Functions:** 4
- **Triggers:** 4

---

## Tables, Columns, Foreign Keys & RLS

### `app_users`
- **Defined in:** `supabase/phase5_users.sql`
- **RLS:** Enabled (10 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> employees(id)`
  - `role_id -> roles(id) (from phase6_auth_rbac.sql)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE CASCADE` |
| `email` | `text UNIQUE NOT NULL` |
| `password` | `text` |
| `department` | `text` |
| `role` | `text NOT NULL DEFAULT 'Viewer'` |
| `status` | `text NOT NULL DEFAULT 'Active'` |
| `last_login` | `timestamptz` |
| `created_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase6_auth_rbac.sql: ADD role_id uuid REFERENCES roles(id) ON DELETE SET NULL`
- `phase6_auth_rbac.sql: ADD auth_id uuid UNIQUE`
- `phase7_profiles.sql: ADD avatar_url text`

**RLS Policies:**
- `Allow public select on app_users` (SELECT) — `supabase/phase5_users.sql`
- `Allow public insert on app_users` (INSERT) — `supabase/phase5_users.sql`
- `Allow public update on app_users` (UPDATE) — `supabase/phase5_users.sql`
- `Allow public delete on app_users` (DELETE) — `supabase/phase5_users.sql`
- `Users can read all users` (SELECT) — `supabase/phase6_auth_rbac.sql`
- `Users can read their own profile` (SELECT) — `supabase/phase6_auth_rbac.sql`
- `Only permitted users can update app_users` (UPDATE) — `supabase/phase6_auth_rbac.sql`
- `Users can read all users` (SELECT) — `supabase/phase8.3_fix_read_access.sql`
- `Allow read on app_users` (SELECT) — `supabase/phase8.5_force_select.sql`
- `Users can update their own profile` (UPDATE) — `supabase/phase8_fix_rls.sql`

### `approval_workflows`
- **Defined in:** `supabase/phase13_approval_workflows.sql`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `module` | `text NOT NULL` |
| `step_order` | `integer NOT NULL` |
| `approver_type` | `text NOT NULL` |
| `approver_value` | `text` |
| `created_at` | `timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL` |

**RLS Policies:**
- `Enable read anon` (SELECT) — `supabase/phase13_approval_workflows.sql`
- `Enable insert anon` (INSERT) — `supabase/phase13_approval_workflows.sql`
- `Enable update anon` (UPDATE) — `supabase/phase13_approval_workflows.sql`
- `Enable delete anon` (DELETE) — `supabase/phase13_approval_workflows.sql`

### `attendance`
- **Defined in:** `supabase/(altered in attendance_audit.sql)`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE CASCADE` |
| `date` | `date DEFAULT current_date` |
| `status` | `text NOT NULL DEFAULT 'Present'` |
| `notes` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `attendance_audit.sql: ADD marked_by text DEFAULT 'Admin'`
- `attendance_audit.sql: ADD remarks text`

**RLS Policies:**
- `Allow public and authenticated select on attendance` (SELECT) — `supabase/schema.sql`
- `Allow public and authenticated insert on attendance` (INSERT) — `supabase/schema.sql`
- `Allow public and authenticated update on attendance` (UPDATE) — `supabase/schema.sql`
- `Allow public and authenticated delete on attendance` (DELETE) — `supabase/schema.sql`

### `attendance_audit_log`
- **Defined in:** `supabase/attendance_audit.sql`
- **RLS:** Enabled (2 policies defined across scripts)
- **Foreign Keys:**
  - `attendance_id -> attendance(id)`
  - `employee_id -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `attendance_id` | `uuid REFERENCES attendance(id) ON DELETE CASCADE` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE CASCADE` |
| `date` | `date NOT NULL` |
| `previous_status` | `text` |
| `new_status` | `text NOT NULL` |
| `changed_by` | `text NOT NULL DEFAULT 'Admin'` |
| `reason` | `text` |
| `remarks` | `text` |
| `changed_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on attendance_audit_log` (SELECT) — `supabase/attendance_audit.sql`
- `Allow public insert on attendance_audit_log` (INSERT) — `supabase/attendance_audit.sql`

### `audit_logs`
- **Defined in:** `supabase/phase6_auth_rbac.sql`
- **RLS:** Enabled (1 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> employees(id)`
  - `user_id -> app_users(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE SET NULL` |
| `user_id` | `uuid REFERENCES app_users(id) ON DELETE SET NULL` |
| `module` | `text NOT NULL` |
| `action` | `text NOT NULL` |
| `record_id` | `text` |
| `old_data` | `jsonb` |
| `new_data` | `jsonb` |
| `ip_address` | `text` |
| `user_agent` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Super Admins can view audit logs` (SELECT) — `supabase/phase6_auth_rbac.sql`

### `clients`
- **Defined in:** `supabase/phase1_2.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text NOT NULL` |
| `contact_person` | `text` |
| `email` | `text` |
| `phone` | `text` |
| `address` | `text` |
| `status` | `text DEFAULT 'Active'` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on clients` (SELECT) — `supabase/phase1_2.sql`
- `Allow public insert on clients` (INSERT) — `supabase/phase1_2.sql`
- `Allow public update on clients` (UPDATE) — `supabase/phase1_2.sql`

### `company_documents`
- **Defined in:** `supabase/phase10_company_documents.sql`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:**
  - `parent_id -> public.company_documents(id)`
  - `created_by -> public.app_users(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `parent_id` | `uuid REFERENCES public.company_documents(id) ON DELETE CASCADE` |
| `name` | `text NOT NULL` |
| `type` | `text NOT NULL CHECK (type IN ('folder', 'file'))` |
| `file_url` | `text` |
| `file_size` | `bigint` |
| `content_type` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |
| `created_by` | `uuid REFERENCES public.app_users(id) ON DELETE SET NULL` |

**RLS Policies:**
- `Enable read anon` (SELECT) — `supabase/phase10_company_documents.sql`
- `Enable insert anon` (INSERT) — `supabase/phase10_company_documents.sql`
- `Enable update anon` (UPDATE) — `supabase/phase10_company_documents.sql`
- `Enable delete anon` (DELETE) — `supabase/phase10_company_documents.sql`

### `company_settings`
- **Defined in:** `supabase/phase7_settings.sql`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `key` | `text PRIMARY KEY` |
| `value` | `text NOT NULL` |
| `updated_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on company_settings` (SELECT) — `supabase/phase7_settings.sql`
- `Allow public insert on company_settings` (INSERT) — `supabase/phase7_settings.sql`
- `Allow public update on company_settings` (UPDATE) — `supabase/phase7_settings.sql`
- `Allow public delete on company_settings` (DELETE) — `supabase/phase7_settings.sql`

### `contractors`
- **Defined in:** `supabase/phase1_2.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text NOT NULL` |
| `specialization` | `text NOT NULL` |
| `contact_person` | `text` |
| `phone` | `text` |
| `email` | `text` |
| `status` | `text DEFAULT 'Active'` |
| `rating` | `integer CHECK (rating >= 1 AND rating <= 5)` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on contractors` (SELECT) — `supabase/phase1_2.sql`
- `Allow public insert on contractors` (INSERT) — `supabase/phase1_2.sql`
- `Allow public update on contractors` (UPDATE) — `supabase/phase1_2.sql`

### `departments`
- **Defined in:** `supabase/phase8_hierarchy.sql`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text UNIQUE NOT NULL` |
| `description` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |
| `updated_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Enable read access for departments` (SELECT) — `supabase/phase8.3_fix_read_access.sql`
- `Allow read on departments` (SELECT) — `supabase/phase8.5_force_select.sql`
- `Allow read on departments` (SELECT) — `supabase/phase8_hierarchy.sql`
- `Allow super admin modify departments` (ALL) — `supabase/phase8_hierarchy.sql`

### `employee_shifts`
- **Defined in:** `supabase/phase3_4.sql`
- **RLS:** Enabled (2 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> employees(id)`
  - `shift_id -> shifts(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE CASCADE` |
| `shift_id` | `uuid REFERENCES shifts(id) ON DELETE CASCADE` |
| `effective_from` | `date NOT NULL` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on employee_shifts` (SELECT) — `supabase/phase3_4.sql`
- `Allow public insert on employee_shifts` (INSERT) — `supabase/phase3_4.sql`

### `employees`
- **Defined in:** `supabase/(altered in phase13_approval_workflows.sql)`
- **RLS:** Enabled (16 policies defined across scripts)
- **Foreign Keys:**
  - `manager_id -> public.employees(id) (from phase13_approval_workflows.sql)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `text UNIQUE` |
| `name` | `text NOT NULL` |
| `email` | `text UNIQUE` |
| `phone` | `text` |
| `role` | `text NOT NULL` |
| `department` | `text` |
| `project` | `text` |
| `status` | `text NOT NULL DEFAULT 'Active'` |
| `joining_date` | `date DEFAULT current_date` |
| `salary` | `numeric` |
| `created_at` | `timestamptz DEFAULT now()` |
| `updated_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase13_approval_workflows.sql: ADD manager_id uuid REFERENCES public.employees(id)`
- `phase7_profiles.sql: ADD avatar_url text`

**RLS Policies:**
- `Enable read anon` (SELECT) — `supabase/phase11_fix_employees_rls.sql`
- `Enable insert anon` (INSERT) — `supabase/phase11_fix_employees_rls.sql`
- `Enable update anon` (UPDATE) — `supabase/phase11_fix_employees_rls.sql`
- `Enable delete anon` (DELETE) — `supabase/phase11_fix_employees_rls.sql`
- `Enable read access for employees` (SELECT) — `supabase/phase6_auth_rbac.sql`
- `Enable update for employees` (UPDATE) — `supabase/phase6_auth_rbac.sql`
- `Enable insert for HR staff` (INSERT) — `supabase/phase8.2_fix_employees_rls.sql`
- `Enable update for HR staff` (UPDATE) — `supabase/phase8.2_fix_employees_rls.sql`
- `Enable delete for HR staff` (DELETE) — `supabase/phase8.2_fix_employees_rls.sql`
- `Enable read access for employees` (SELECT) — `supabase/phase8.3_fix_read_access.sql`
- `Allow read on employees` (SELECT) — `supabase/phase8.5_force_select.sql`
- `Users can update own employee record` (UPDATE) — `supabase/phase8_fix_rls.sql`
- `Allow public and authenticated select on employees` (SELECT) — `supabase/schema.sql`
- `Allow public and authenticated insert on employees` (INSERT) — `supabase/schema.sql`
- `Allow public and authenticated update on employees` (UPDATE) — `supabase/schema.sql`
- `Allow public and authenticated delete on employees` (DELETE) — `supabase/schema.sql`

### `equipment`
- **Defined in:** `supabase/phase1_2.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:**
  - `current_project_id -> projects(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text NOT NULL` |
| `category` | `text NOT NULL` |
| `serial_number` | `text` |
| `current_project_id` | `uuid REFERENCES projects(id) ON DELETE SET NULL` |
| `status` | `text DEFAULT 'Available'` |
| `last_maintenance_date` | `date` |
| `next_maintenance_date` | `date` |
| `created_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase7_settings.sql: ADD maintenance_notes text`

**RLS Policies:**
- `Allow public select on equipment` (SELECT) — `supabase/phase1_2.sql`
- `Allow public insert on equipment` (INSERT) — `supabase/phase1_2.sql`
- `Allow public update on equipment` (UPDATE) — `supabase/phase1_2.sql`

### `expenses`
- **Defined in:** `supabase/phase3_4.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:**
  - `project_id -> projects(id)`
  - `submitted_by -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `project_id` | `uuid REFERENCES projects(id) ON DELETE CASCADE` |
| `title` | `text NOT NULL` |
| `amount` | `numeric NOT NULL CHECK (amount >= 0)` |
| `category` | `text NOT NULL` |
| `date` | `date NOT NULL` |
| `status` | `text DEFAULT 'Pending'` |
| `submitted_by` | `uuid REFERENCES employees(id)` |
| `receipt_url` | `text` |
| `notes` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on expenses` (SELECT) — `supabase/phase3_4.sql`
- `Allow public insert on expenses` (INSERT) — `supabase/phase3_4.sql`
- `Allow public update on expenses` (UPDATE) — `supabase/phase3_4.sql`

### `hr_documents`
- **Defined in:** `supabase/phase9_hr_documents.sql`
- **RLS:** Enabled (8 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> public.employees(id)`
  - `parent_id -> public.hr_documents(id)`
  - `created_by -> public.app_users(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL` |
| `parent_id` | `uuid REFERENCES public.hr_documents(id) ON DELETE CASCADE` |
| `name` | `text NOT NULL` |
| `type` | `text NOT NULL CHECK (type IN ('folder', 'file'))` |
| `file_url` | `text` |
| `file_size` | `bigint` |
| `content_type` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |
| `created_by` | `uuid REFERENCES public.app_users(id) ON DELETE SET NULL` |

**RLS Policies:**
- `Enable read all` (SELECT) — `supabase/phase9_fix_rls.sql`
- `Enable insert all` (INSERT) — `supabase/phase9_fix_rls.sql`
- `Enable update all` (UPDATE) — `supabase/phase9_fix_rls.sql`
- `Enable delete all` (DELETE) — `supabase/phase9_fix_rls.sql`
- `Enable read for HR and owners` (SELECT) — `supabase/phase9_hr_documents.sql`
- `Enable insert for HR` (INSERT) — `supabase/phase9_hr_documents.sql`
- `Enable update for HR` (UPDATE) — `supabase/phase9_hr_documents.sql`
- `Enable delete for HR` (DELETE) — `supabase/phase9_hr_documents.sql`

### `job_roles`
- **Defined in:** `supabase/phase8_hierarchy.sql`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:**
  - `department_id -> public.departments(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text NOT NULL` |
| `department_id` | `uuid REFERENCES public.departments(id) ON DELETE CASCADE` |
| `access_level` | `text` |
| `description` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |
| `updated_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Enable read access for job_roles` (SELECT) — `supabase/phase8.3_fix_read_access.sql`
- `Allow read on job_roles` (SELECT) — `supabase/phase8.5_force_select.sql`
- `Allow read on job_roles` (SELECT) — `supabase/phase8_hierarchy.sql`
- `Allow super admin modify job_roles` (ALL) — `supabase/phase8_hierarchy.sql`

### `leave_balances`
- **Defined in:** `supabase/phase3_4.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE CASCADE` |
| `year` | `integer NOT NULL` |
| `annual_total` | `integer DEFAULT 14` |
| `annual_used` | `integer DEFAULT 0` |
| `sick_total` | `integer DEFAULT 7` |
| `sick_used` | `integer DEFAULT 0` |
| `casual_total` | `integer DEFAULT 7` |
| `casual_used` | `integer DEFAULT 0` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on leave_balances` (SELECT) — `supabase/phase3_4.sql`
- `Allow public insert on leave_balances` (INSERT) — `supabase/phase3_4.sql`
- `Allow public update on leave_balances` (UPDATE) — `supabase/phase3_4.sql`

### `leave_requests`
- **Defined in:** `supabase/(altered in phase13_leave_enforcement.sql)`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> employees(id)`
  - `approved_by -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE CASCADE` |
| `leave_type` | `text NOT NULL` |
| `start_date` | `date NOT NULL` |
| `end_date` | `date NOT NULL` |
| `status` | `text NOT NULL DEFAULT 'Pending'` |
| `reason` | `text` |
| `approved_by` | `uuid REFERENCES employees(id)` |
| `created_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase13_leave_enforcement.sql: ADD current_approval_step integer DEFAULT 1`

**RLS Policies:**
- `Allow public and authenticated select on leave_requests` (SELECT) — `supabase/schema.sql`
- `Allow public and authenticated insert on leave_requests` (INSERT) — `supabase/schema.sql`
- `Allow public and authenticated update on leave_requests` (UPDATE) — `supabase/schema.sql`
- `Allow public and authenticated delete on leave_requests` (DELETE) — `supabase/schema.sql`

### `materials`
- **Defined in:** `supabase/phase1_2.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `item_name` | `text NOT NULL` |
| `category` | `text NOT NULL` |
| `current_stock` | `numeric DEFAULT 0` |
| `unit` | `text NOT NULL` |
| `reorder_level` | `numeric DEFAULT 0` |
| `location` | `text` |
| `status` | `text DEFAULT 'Healthy'` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on materials` (SELECT) — `supabase/phase1_2.sql`
- `Allow public insert on materials` (INSERT) — `supabase/phase1_2.sql`
- `Allow public update on materials` (UPDATE) — `supabase/phase1_2.sql`

### `payroll_runs`
- **Defined in:** `supabase/(altered in phase7_settings.sql)`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:**
  - `employee_id -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `employee_id` | `uuid REFERENCES employees(id) ON DELETE CASCADE` |
| `period_month` | `integer NOT NULL CHECK (period_month BETWEEN 1 AND 12)` |
| `period_year` | `integer NOT NULL` |
| `working_days` | `integer DEFAULT 26` |
| `present_days` | `integer DEFAULT 0` |
| `absent_days` | `integer DEFAULT 0` |
| `leave_days` | `integer DEFAULT 0` |
| `half_days` | `integer DEFAULT 0` |
| `on_duty_days` | `integer DEFAULT 0` |
| `gross_salary` | `numeric DEFAULT 0` |
| `absent_deduction` | `numeric DEFAULT 0` |
| `half_day_deduction` | `numeric DEFAULT 0` |
| `net_salary` | `numeric DEFAULT 0` |
| `status` | `text DEFAULT 'Draft'` |
| `remarks` | `text` |
| `generated_by` | `text DEFAULT 'Admin'` |
| `generated_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase7_settings.sql: ADD pf_deduction numeric(10,2) DEFAULT 0`
- `phase7_settings.sql: ADD esi_deduction numeric(10,2) DEFAULT 0`
- `phase7_settings.sql: ADD tax_deduction numeric(10,2) DEFAULT 0`
- `phase7_settings.sql: ADD pf_pct numeric DEFAULT 12`
- `phase7_settings.sql: ADD esi_pct numeric DEFAULT 1.75`

**RLS Policies:**
- `Allow public select on payroll_runs` (SELECT) — `supabase/projects_payroll.sql`
- `Allow public insert on payroll_runs` (INSERT) — `supabase/projects_payroll.sql`
- `Allow public update on payroll_runs` (UPDATE) — `supabase/projects_payroll.sql`

### `permissions`
- **Defined in:** `supabase/phase6_auth_rbac.sql`
- **RLS:** Not explicitly enabled in parsed scripts (0 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `module` | `text NOT NULL` |
| `action` | `text NOT NULL` |
| `description` | `text` |

### `projects`
- **Defined in:** `supabase/(altered in phase1_2.sql)`
- **RLS:** Enabled (8 policies defined across scripts)
- **Foreign Keys:**
  - `client_id -> clients(id) (from phase1_2.sql)`
  - `manager_id -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `project_code` | `text UNIQUE` |
| `name` | `text NOT NULL` |
| `client` | `text` |
| `description` | `text` |
| `status` | `text NOT NULL DEFAULT 'Planning'` |
| `completion_pct` | `integer DEFAULT 0 CHECK (completion_pct BETWEEN 0 AND 100)` |
| `start_date` | `date` |
| `end_date` | `date` |
| `budget` | `numeric` |
| `spent` | `numeric DEFAULT 0` |
| `location` | `text` |
| `manager_id` | `uuid REFERENCES employees(id)` |
| `created_at` | `timestamptz DEFAULT now()` |
| `updated_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase1_2.sql: ADD client_id uuid REFERENCES clients(id)`

**RLS Policies:**
- `Enable read access for permitted users` (SELECT) — `supabase/phase6_auth_rbac.sql`
- `Enable insert for permitted users` (INSERT) — `supabase/phase6_auth_rbac.sql`
- `Enable update for permitted users` (UPDATE) — `supabase/phase6_auth_rbac.sql`
- `Enable delete for permitted users` (DELETE) — `supabase/phase6_auth_rbac.sql`
- `Allow public select on projects` (SELECT) — `supabase/projects_payroll.sql`
- `Allow public insert on projects` (INSERT) — `supabase/projects_payroll.sql`
- `Allow public update on projects` (UPDATE) — `supabase/projects_payroll.sql`
- `Allow public delete on projects` (DELETE) — `supabase/projects_payroll.sql`

### `purchase_orders`
- **Defined in:** `supabase/(altered in phase12_procurement.sql)`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:**
  - `vendor_id -> vendors(id)`
  - `project_id -> projects(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `po_number` | `text UNIQUE NOT NULL` |
| `vendor_id` | `uuid REFERENCES vendors(id) ON DELETE CASCADE` |
| `project_id` | `uuid REFERENCES projects(id) ON DELETE CASCADE` |
| `order_date` | `date NOT NULL` |
| `expected_delivery` | `date` |
| `total_amount` | `numeric NOT NULL` |
| `status` | `text DEFAULT 'Draft'` |
| `created_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase12_procurement.sql: ADD tax_amount numeric DEFAULT 0, ADD COLUMN IF NOT EXISTS freight_amount numeric DEFAULT 0, ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0`
- `phase7_settings.sql: ADD line_items jsonb DEFAULT '[]'::jsonb`

**RLS Policies:**
- `Allow public select on purchase_orders` (SELECT) — `supabase/phase1_2.sql`
- `Allow public insert on purchase_orders` (INSERT) — `supabase/phase1_2.sql`
- `Allow public update on purchase_orders` (UPDATE) — `supabase/phase1_2.sql`

### `role_permissions`
- **Defined in:** `supabase/phase6_auth_rbac.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:**
  - `role_id -> roles(id)`
  - `permission_id -> permissions(id)`

| Column | Definition |
| :--- | :--- |
| `role_id` | `uuid REFERENCES roles(id) ON DELETE CASCADE` |
| `permission_id` | `uuid REFERENCES permissions(id) ON DELETE CASCADE` |
| `role_name` | `text NOT NULL` |
| `menu_key` | `text NOT NULL` |
| `can_access` | `boolean DEFAULT true` |
| `created_at` | `timestamptz DEFAULT now()` |
| `updated_at` | `timestamptz DEFAULT now()` |

**Altered Columns (`ALTER TABLE ADD COLUMN`):**
- `phase8.1_granular_permissions.sql: ADD can_create boolean DEFAULT false, ADD COLUMN IF NOT EXISTS can_edit boolean DEFAULT false, ADD COLUMN IF NOT EXISTS can_delete boolean DEFAULT false, ADD COLUMN IF NOT EXISTS can_approve boolean DEFAULT false`

**RLS Policies:**
- `Allow read on role_permissions` (SELECT) — `supabase/phase8.5_force_select.sql`
- `Allow read on role_permissions` (SELECT) — `supabase/phase8_hierarchy.sql`
- `Allow super admin modify role_permissions` (ALL) — `supabase/phase8_hierarchy.sql`

### `roles`
- **Defined in:** `supabase/phase6_auth_rbac.sql`
- **RLS:** Not explicitly enabled in parsed scripts (0 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text UNIQUE NOT NULL` |
| `description` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |

### `safety_incidents`
- **Defined in:** `supabase/phase3_4.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:**
  - `project_id -> projects(id)`
  - `reported_by -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `project_id` | `uuid REFERENCES projects(id) ON DELETE CASCADE` |
| `incident_date` | `date NOT NULL` |
| `reported_by` | `uuid REFERENCES employees(id)` |
| `severity` | `text NOT NULL` |
| `description` | `text NOT NULL` |
| `action_taken` | `text` |
| `status` | `text DEFAULT 'Open'` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on safety_incidents` (SELECT) — `supabase/phase3_4.sql`
- `Allow public insert on safety_incidents` (INSERT) — `supabase/phase3_4.sql`
- `Allow public update on safety_incidents` (UPDATE) — `supabase/phase3_4.sql`

### `shifts`
- **Defined in:** `supabase/phase3_4.sql`
- **RLS:** Enabled (2 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text NOT NULL` |
| `start_time` | `time NOT NULL` |
| `end_time` | `time NOT NULL` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on shifts` (SELECT) — `supabase/phase3_4.sql`
- `Allow public insert on shifts` (INSERT) — `supabase/phase3_4.sql`

### `site_reports`
- **Defined in:** `supabase/phase3_4.sql`
- **RLS:** Enabled (2 policies defined across scripts)
- **Foreign Keys:**
  - `project_id -> projects(id)`
  - `submitted_by -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `project_id` | `uuid REFERENCES projects(id) ON DELETE CASCADE` |
| `report_date` | `date NOT NULL` |
| `submitted_by` | `uuid REFERENCES employees(id)` |
| `weather` | `text` |
| `work_completed` | `text` |
| `issues_faced` | `text` |
| `materials_used` | `text` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on site_reports` (SELECT) — `supabase/phase3_4.sql`
- `Allow public insert on site_reports` (INSERT) — `supabase/phase3_4.sql`

### `tasks`
- **Defined in:** `supabase/projects_payroll.sql`
- **RLS:** Enabled (4 policies defined across scripts)
- **Foreign Keys:**
  - `project_id -> projects(id)`
  - `assigned_to -> employees(id)`

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `project_id` | `uuid REFERENCES projects(id) ON DELETE CASCADE` |
| `title` | `text NOT NULL` |
| `description` | `text` |
| `assigned_to` | `uuid REFERENCES employees(id)` |
| `status` | `text NOT NULL DEFAULT 'To Do'` |
| `priority` | `text NOT NULL DEFAULT 'Medium'` |
| `due_date` | `date` |
| `completed_at` | `timestamptz` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on tasks` (SELECT) — `supabase/projects_payroll.sql`
- `Allow public insert on tasks` (INSERT) — `supabase/projects_payroll.sql`
- `Allow public update on tasks` (UPDATE) — `supabase/projects_payroll.sql`
- `Allow public delete on tasks` (DELETE) — `supabase/projects_payroll.sql`

### `vendors`
- **Defined in:** `supabase/phase1_2.sql`
- **RLS:** Enabled (3 policies defined across scripts)
- **Foreign Keys:** None

| Column | Definition |
| :--- | :--- |
| `id` | `uuid DEFAULT gen_random_uuid() PRIMARY KEY` |
| `name` | `text NOT NULL` |
| `category` | `text NOT NULL` |
| `contact_person` | `text` |
| `phone` | `text` |
| `email` | `text` |
| `status` | `text DEFAULT 'Active'` |
| `created_at` | `timestamptz DEFAULT now()` |

**RLS Policies:**
- `Allow public select on vendors` (SELECT) — `supabase/phase1_2.sql`
- `Allow public insert on vendors` (INSERT) — `supabase/phase1_2.sql`
- `Allow public update on vendors` (UPDATE) — `supabase/phase1_2.sql`

---

## Functions

| Function | Arguments | Returns | Source File |
| :--- | :--- | :--- | :--- |
| `generate_employee_id` | `none` | `TRIGGER` | `supabase/phase6_auth_rbac.sql` |
| `has_permission` | `user_auth_id uuid, req_module text, req_action text` | `boolean` | `supabase/phase6_auth_rbac.sql` |
| `log_audit_event` | `none` | `TRIGGER` | `supabase/phase6_auth_rbac.sql` |
| `has_permission` | `user_auth_id uuid, req_module text, req_action text` | `boolean` | `supabase/phase8.4_fix_has_permission.sql` |

## Triggers

| Trigger | Table | Timing / Event | Source File |
| :--- | :--- | :--- | :--- |
| `trigger_generate_employee_id` | `employees` | `BEFORE INSERT` | `supabase/phase6_auth_rbac.sql` |
| `audit_projects` | `projects` | `AFTER INSERT OR UPDATE OR DELETE` | `supabase/phase6_auth_rbac.sql` |
| `audit_attendance` | `attendance` | `AFTER INSERT OR UPDATE OR DELETE` | `supabase/phase6_auth_rbac.sql` |
| `audit_leave_requests` | `leave_requests` | `AFTER INSERT OR UPDATE OR DELETE` | `supabase/phase6_auth_rbac.sql` |