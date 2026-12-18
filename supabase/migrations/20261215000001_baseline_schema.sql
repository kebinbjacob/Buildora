-- Frozen Baseline Schema (Phase 0, Task d)
-- Consolidated from legacy supabase/*.sql scripts

-- ==========================================
-- SOURCE: supabase/schema.sql
-- ==========================================
-- Sandune Core HR & Supabase Integration Schema Definition

-- ==========================================
-- 1. Table Definitions
-- ==========================================

-- Table: employees
CREATE TABLE IF NOT EXISTS employees (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id text UNIQUE,
  name text NOT NULL,
  email text UNIQUE,
  phone text,
  role text NOT NULL,
  department text,
  project text,
  status text NOT NULL DEFAULT 'Active',
  joining_date date DEFAULT current_date,
  salary numeric,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Table: attendance
CREATE TABLE IF NOT EXISTS attendance (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  date date DEFAULT current_date,
  check_in text,
  check_out text,
  status text NOT NULL DEFAULT 'Present',
  notes text,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT unique_employee_date UNIQUE(employee_id, date)
);

-- Table: leave_requests
CREATE TABLE IF NOT EXISTS leave_requests (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  leave_type text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'Pending',
  reason text,
  approved_by uuid REFERENCES employees(id),
  created_at timestamptz DEFAULT now()
);

-- ==========================================
-- 2. Enable Row Level Security (RLS)
-- ==========================================
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- 3. RLS Policies (public/anon & authenticated)
-- ==========================================

-- Policies for employees table
DROP POLICY IF EXISTS "Allow public and authenticated select on employees" ON employees;
DROP POLICY IF EXISTS "Allow public and authenticated insert on employees" ON employees;
DROP POLICY IF EXISTS "Allow public and authenticated update on employees" ON employees;
DROP POLICY IF EXISTS "Allow public and authenticated delete on employees" ON employees;

CREATE POLICY "Allow public and authenticated select on employees" ON employees FOR SELECT TO public USING (true);
CREATE POLICY "Allow public and authenticated insert on employees" ON employees FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public and authenticated update on employees" ON employees FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public and authenticated delete on employees" ON employees FOR DELETE TO public USING (true);

-- Policies for attendance table
DROP POLICY IF EXISTS "Allow public and authenticated select on attendance" ON attendance;
DROP POLICY IF EXISTS "Allow public and authenticated insert on attendance" ON attendance;
DROP POLICY IF EXISTS "Allow public and authenticated update on attendance" ON attendance;
DROP POLICY IF EXISTS "Allow public and authenticated delete on attendance" ON attendance;

CREATE POLICY "Allow public and authenticated select on attendance" ON attendance FOR SELECT TO public USING (true);
CREATE POLICY "Allow public and authenticated insert on attendance" ON attendance FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public and authenticated update on attendance" ON attendance FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public and authenticated delete on attendance" ON attendance FOR DELETE TO public USING (true);

-- Policies for leave_requests table
DROP POLICY IF EXISTS "Allow public and authenticated select on leave_requests" ON leave_requests;
DROP POLICY IF EXISTS "Allow public and authenticated insert on leave_requests" ON leave_requests;
DROP POLICY IF EXISTS "Allow public and authenticated update on leave_requests" ON leave_requests;
DROP POLICY IF EXISTS "Allow public and authenticated delete on leave_requests" ON leave_requests;

CREATE POLICY "Allow public and authenticated select on leave_requests" ON leave_requests FOR SELECT TO public USING (true);
CREATE POLICY "Allow public and authenticated insert on leave_requests" ON leave_requests FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public and authenticated update on leave_requests" ON leave_requests FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public and authenticated delete on leave_requests" ON leave_requests FOR DELETE TO public USING (true);


-- ==========================================
-- 4. Seed Data
-- ==========================================
-- No seed data. All data is managed via the application and admin panel.
-- Use setup_superadmin.sql to create the initial SUPER_ADMIN account.



-- ==========================================
-- SOURCE: supabase/phase1_2.sql
-- ==========================================
-- ==========================================
-- Phase 1 & 2: CRM & Resources 
-- ==========================================

-- Clients
CREATE TABLE IF NOT EXISTS clients (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  contact_person text,
  email text,
  phone text,
  address text,
  status text DEFAULT 'Active',
  created_at timestamptz DEFAULT now()
);

-- Contractors
CREATE TABLE IF NOT EXISTS contractors (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  specialization text NOT NULL,
  contact_person text,
  phone text,
  email text,
  status text DEFAULT 'Active',
  rating integer CHECK (rating >= 1 AND rating <= 5),
  created_at timestamptz DEFAULT now()
);

-- Vendors
CREATE TABLE IF NOT EXISTS vendors (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL,
  contact_person text,
  phone text,
  email text,
  status text DEFAULT 'Active',
  created_at timestamptz DEFAULT now()
);

-- Materials (Inventory)
CREATE TABLE IF NOT EXISTS materials (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  item_name text NOT NULL,
  category text NOT NULL,
  current_stock numeric DEFAULT 0,
  unit text NOT NULL,
  reorder_level numeric DEFAULT 0,
  location text,
  status text DEFAULT 'Healthy',
  created_at timestamptz DEFAULT now()
);

-- Projects (placed before equipment/site_reports/expenses that reference it)
CREATE TABLE IF NOT EXISTS projects (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_code text UNIQUE,
  name text NOT NULL,
  client text,
  description text,
  status text NOT NULL DEFAULT 'Planning',
  completion_pct integer DEFAULT 0 CHECK (completion_pct BETWEEN 0 AND 100),
  start_date date,
  end_date date,
  budget numeric,
  spent numeric DEFAULT 0,
  location text,
  manager_id uuid REFERENCES employees(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  period_month integer NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  period_year integer NOT NULL,
  working_days integer DEFAULT 26,
  present_days integer DEFAULT 0,
  absent_days integer DEFAULT 0,
  leave_days integer DEFAULT 0,
  half_days integer DEFAULT 0,
  on_duty_days integer DEFAULT 0,
  gross_salary numeric DEFAULT 0,
  absent_deduction numeric DEFAULT 0,
  half_day_deduction numeric DEFAULT 0,
  net_salary numeric DEFAULT 0,
  status text DEFAULT 'Draft',
  remarks text,
  generated_by text DEFAULT 'Admin',
  generated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, period_month, period_year)
);

-- Equipment (Machinery)
CREATE TABLE IF NOT EXISTS equipment (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL,
  serial_number text,
  current_project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  status text DEFAULT 'Available',
  last_maintenance_date date,
  next_maintenance_date date,
  created_at timestamptz DEFAULT now()
);

-- Procurement (Purchase Orders)
CREATE TABLE IF NOT EXISTS purchase_orders (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  po_number text UNIQUE NOT NULL,
  vendor_id uuid REFERENCES vendors(id) ON DELETE CASCADE,
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  order_date date NOT NULL,
  expected_delivery date,
  total_amount numeric NOT NULL,
  status text DEFAULT 'Draft',
  created_at timestamptz DEFAULT now()
);

-- Update Projects table to link to clients (optional but good for CRM)
-- We originally created 'client text', but let's add client_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='projects' AND column_name='client_id'
  ) THEN
    ALTER TABLE projects ADD COLUMN client_id uuid REFERENCES clients(id);
  END IF;
END $$;


-- ==========================================
-- RLS Policies
-- ==========================================

ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE contractors ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select on clients" ON clients FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on clients" ON clients FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on clients" ON clients FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public select on contractors" ON contractors FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on contractors" ON contractors FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on contractors" ON contractors FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public select on vendors" ON vendors FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on vendors" ON vendors FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on vendors" ON vendors FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public select on materials" ON materials FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on materials" ON materials FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on materials" ON materials FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public select on equipment" ON equipment FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on equipment" ON equipment FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on equipment" ON equipment FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public select on purchase_orders" ON purchase_orders FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on purchase_orders" ON purchase_orders FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on purchase_orders" ON purchase_orders FOR UPDATE TO public USING (true) WITH CHECK (true);


-- No seed data. All CRM records (clients, contractors, vendors) are created via the application.



-- ==========================================
-- SOURCE: supabase/phase3_4.sql
-- ==========================================
-- ==========================================
-- Phase 3: Finance & Operations
-- ==========================================

-- Expenses
CREATE TABLE IF NOT EXISTS expenses (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  amount numeric NOT NULL CHECK (amount >= 0),
  category text NOT NULL,
  date date NOT NULL,
  status text DEFAULT 'Pending',
  submitted_by uuid REFERENCES employees(id),
  receipt_url text,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Site Reports
CREATE TABLE IF NOT EXISTS site_reports (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  report_date date NOT NULL,
  submitted_by uuid REFERENCES employees(id),
  weather text,
  work_completed text,
  issues_faced text,
  materials_used text,
  created_at timestamptz DEFAULT now()
);

-- Safety Incidents
CREATE TABLE IF NOT EXISTS safety_incidents (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  incident_date date NOT NULL,
  reported_by uuid REFERENCES employees(id),
  severity text NOT NULL,
  description text NOT NULL,
  action_taken text,
  status text DEFAULT 'Open',
  created_at timestamptz DEFAULT now()
);

-- ==========================================
-- Phase 4: HR Additions & Settings
-- ==========================================

-- Shifts
CREATE TABLE IF NOT EXISTS shifts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Shift Assignments
CREATE TABLE IF NOT EXISTS employee_shifts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  shift_id uuid REFERENCES shifts(id) ON DELETE CASCADE,
  effective_from date NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Leave Balances
CREATE TABLE IF NOT EXISTS leave_balances (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  year integer NOT NULL,
  annual_total integer DEFAULT 14,
  annual_used integer DEFAULT 0,
  sick_total integer DEFAULT 7,
  sick_used integer DEFAULT 0,
  casual_total integer DEFAULT 7,
  casual_used integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, year)
);

-- ==========================================
-- RLS Policies
-- ==========================================

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE safety_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select on expenses" ON expenses FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on expenses" ON expenses FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on expenses" ON expenses FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public select on site_reports" ON site_reports FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on site_reports" ON site_reports FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "Allow public select on safety_incidents" ON safety_incidents FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on safety_incidents" ON safety_incidents FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on safety_incidents" ON safety_incidents FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public select on shifts" ON shifts FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on shifts" ON shifts FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "Allow public select on employee_shifts" ON employee_shifts FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on employee_shifts" ON employee_shifts FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "Allow public select on leave_balances" ON leave_balances FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on leave_balances" ON leave_balances FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on leave_balances" ON leave_balances FOR UPDATE TO public USING (true) WITH CHECK (true);

-- Seed some shifts
INSERT INTO shifts (name, start_time, end_time) VALUES 
('Morning Shift', '08:00', '17:00'),
('Evening Shift', '16:00', '01:00'),
('Night Shift', '00:00', '09:00')
ON CONFLICT DO NOTHING;


-- ==========================================
-- SOURCE: supabase/phase5_users.sql
-- ==========================================
-- ==========================================
-- Phase 5: User Management (App Users)
-- ==========================================

CREATE TABLE IF NOT EXISTS app_users (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  password text,
  department text,
  role text NOT NULL DEFAULT 'Viewer',
  status text NOT NULL DEFAULT 'Active',
  last_login timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;

-- Policies for app_users
CREATE POLICY "Allow public select on app_users" ON app_users FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on app_users" ON app_users FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on app_users" ON app_users FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on app_users" ON app_users FOR DELETE TO public USING (true);


-- No seed data. Use setup_superadmin.sql to create the initial SUPER_ADMIN account.
-- All other users are created via the /settings/users admin panel.



-- ==========================================
-- SOURCE: supabase/phase6_auth_rbac.sql
-- ==========================================
-- ==========================================
-- Phase 6: Auth, RBAC & Audit Logging Refactoring
-- ==========================================

-- 1. CLEANUP DUMMY DATA
-- ==========================================
-- Delete all existing data safely (respecting foreign key cascades).
-- WARNING: This wipes existing prototype data to prepare for production.
TRUNCATE TABLE employees CASCADE;

-- 2. EMPLOYEE ID AUTO-GENERATION
-- ==========================================
CREATE SEQUENCE IF NOT EXISTS employee_seq START WITH 1;

CREATE OR REPLACE FUNCTION generate_employee_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.employee_id IS NULL THEN
    NEW.employee_id := 'EMP-' || LPAD(nextval('employee_seq')::text, 6, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_generate_employee_id ON employees;
CREATE TRIGGER trigger_generate_employee_id
BEFORE INSERT ON employees
FOR EACH ROW EXECUTE FUNCTION generate_employee_id();

-- 3. RBAC SCHEMA (Roles, Menus, Permissions)
-- ==========================================
CREATE TABLE IF NOT EXISTS roles (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text UNIQUE NOT NULL,
  description text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  module text NOT NULL,
  action text NOT NULL, -- CREATE, READ, UPDATE, DELETE, APPROVE, etc.
  description text,
  UNIQUE(module, action)
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id uuid REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- We modify `app_users` to link to `roles` instead of a hardcoded string
-- Since `app_users` already has a `role` text column, we'll keep it for UI compatibility 
-- but add a proper `role_id` for backend RLS checks.
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS role_id uuid REFERENCES roles(id) ON DELETE SET NULL;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS auth_id uuid UNIQUE; -- Links to auth.users.id

-- 4. PERMISSION HELPER FUNCTION
-- ==========================================
-- This function allows RLS policies to simply check `has_permission(auth.uid(), 'PROJECT', 'CREATE')`
CREATE OR REPLACE FUNCTION has_permission(user_auth_id uuid, req_module text, req_action text)
RETURNS boolean AS $$
DECLARE
  v_role_id uuid;
  v_has_perm boolean;
BEGIN
  -- Super Admin bypass (hardcode a bypass if role is SUPER_ADMIN)
  SELECT role_id INTO v_role_id FROM app_users WHERE auth_id = user_auth_id;
  
  IF EXISTS (SELECT 1 FROM roles WHERE id = v_role_id AND name = 'SUPER_ADMIN') THEN
    RETURN true;
  END IF;

  -- Standard check
  SELECT true INTO v_has_perm
  FROM role_permissions rp
  JOIN permissions p ON p.id = rp.permission_id
  WHERE rp.role_id = v_role_id
    AND p.module = req_module
    AND p.action = req_action;

  RETURN COALESCE(v_has_perm, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. AUDIT LOGGING SCHEMA
-- ==========================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  user_id uuid REFERENCES app_users(id) ON DELETE SET NULL,
  module text NOT NULL,
  action text NOT NULL,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
-- Normal users can view logs, but ONLY the system (security definer functions) can insert.
CREATE POLICY "Super Admins can view audit logs" ON audit_logs 
  FOR SELECT TO authenticated 
  USING (has_permission(auth.uid(), 'AUDIT', 'READ'));

-- 6. AUDIT TRIGGER FUNCTION
-- ==========================================
CREATE OR REPLACE FUNCTION log_audit_event()
RETURNS TRIGGER AS $$
DECLARE
  v_employee_id uuid;
  v_user_id uuid;
  v_action text;
BEGIN
  -- Determine action type
  IF TG_OP = 'INSERT' THEN v_action := 'CREATE';
  ELSIF TG_OP = 'UPDATE' THEN v_action := 'UPDATE';
  ELSIF TG_OP = 'DELETE' THEN v_action := 'DELETE';
  END IF;

  -- Look up the employee_id/user_id from the current auth.uid()
  SELECT id, employee_id INTO v_user_id, v_employee_id 
  FROM app_users 
  WHERE auth_id = auth.uid();

  -- We do not log if it's an internal unauthenticated action (like initial seeding)
  IF v_user_id IS NOT NULL THEN
    INSERT INTO audit_logs (employee_id, user_id, module, action, record_id, old_data, new_data)
    VALUES (
      v_employee_id,
      v_user_id,
      TG_TABLE_NAME, -- Module is the table name
      v_action,
      COALESCE(NEW.id::text, OLD.id::text, 'UNKNOWN'),
      CASE WHEN TG_OP = 'DELETE' OR TG_OP = 'UPDATE' THEN to_jsonb(OLD) ELSE NULL END,
      CASE WHEN TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN to_jsonb(NEW) ELSE NULL END
    );
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Attach triggers to core tables
DROP TRIGGER IF EXISTS audit_projects ON projects;
CREATE TRIGGER audit_projects AFTER INSERT OR UPDATE OR DELETE ON projects FOR EACH ROW EXECUTE FUNCTION log_audit_event();

DROP TRIGGER IF EXISTS audit_attendance ON attendance;
CREATE TRIGGER audit_attendance AFTER INSERT OR UPDATE OR DELETE ON attendance FOR EACH ROW EXECUTE FUNCTION log_audit_event();

DROP TRIGGER IF EXISTS audit_leave_requests ON leave_requests;
CREATE TRIGGER audit_leave_requests AFTER INSERT OR UPDATE OR DELETE ON leave_requests FOR EACH ROW EXECUTE FUNCTION log_audit_event();

-- 7. SEED INITIAL ROLES & PERMISSIONS
-- ==========================================
INSERT INTO roles (name, description) VALUES
  ('SUPER_ADMIN', 'Unrestricted system access'),
  ('ADMIN', 'System configuration and management'),
  ('HR_MANAGER', 'Human resources management'),
  ('PROJECT_MANAGER', 'Project and task management'),
  ('ENGINEER', 'Standard operational user'),
  ('VIEWER', 'Read-only access')
ON CONFLICT (name) DO NOTHING;

-- Seed standard permissions
INSERT INTO permissions (module, action) VALUES
  ('PROJECT', 'READ'), ('PROJECT', 'CREATE'), ('PROJECT', 'UPDATE'), ('PROJECT', 'DELETE'),
  ('USER', 'READ'), ('USER', 'CREATE'), ('USER', 'UPDATE'), ('USER', 'DELETE'),
  ('AUDIT', 'READ')
ON CONFLICT DO NOTHING;

-- 8. STRICT RLS POLICIES
-- ==========================================
-- Projects
DROP POLICY IF EXISTS "Allow public and authenticated select on projects" ON projects;
DROP POLICY IF EXISTS "Allow public and authenticated insert on projects" ON projects;
DROP POLICY IF EXISTS "Allow public and authenticated update on projects" ON projects;
DROP POLICY IF EXISTS "Allow public and authenticated delete on projects" ON projects;
CREATE POLICY "Enable read access for permitted users" ON projects FOR SELECT TO authenticated USING (has_permission(auth.uid(), 'PROJECT', 'READ'));
CREATE POLICY "Enable insert for permitted users" ON projects FOR INSERT TO authenticated WITH CHECK (has_permission(auth.uid(), 'PROJECT', 'CREATE'));
CREATE POLICY "Enable update for permitted users" ON projects FOR UPDATE TO authenticated USING (has_permission(auth.uid(), 'PROJECT', 'UPDATE'));
CREATE POLICY "Enable delete for permitted users" ON projects FOR DELETE TO authenticated USING (has_permission(auth.uid(), 'PROJECT', 'DELETE'));

-- Employees
DROP POLICY IF EXISTS "Allow public and authenticated select on employees" ON employees;
DROP POLICY IF EXISTS "Allow public and authenticated insert on employees" ON employees;
DROP POLICY IF EXISTS "Allow public and authenticated update on employees" ON employees;
DROP POLICY IF EXISTS "Allow public and authenticated delete on employees" ON employees;
CREATE POLICY "Enable read access for employees" ON employees FOR SELECT TO authenticated USING (has_permission(auth.uid(), 'USER', 'READ'));
CREATE POLICY "Enable update for employees" ON employees FOR UPDATE TO authenticated USING (has_permission(auth.uid(), 'USER', 'UPDATE'));
-- Delete handled strictly by Super Admin bypass or Service Role

-- App Users (User Profiles)
DROP POLICY IF EXISTS "Allow public select on app_users" ON app_users;
DROP POLICY IF EXISTS "Allow public insert on app_users" ON app_users;
DROP POLICY IF EXISTS "Allow public update on app_users" ON app_users;
DROP POLICY IF EXISTS "Allow public delete on app_users" ON app_users;
CREATE POLICY "Users can read all users" ON app_users FOR SELECT TO authenticated USING (has_permission(auth.uid(), 'USER', 'READ'));
CREATE POLICY "Users can read their own profile" ON app_users FOR SELECT TO authenticated USING (auth_id = auth.uid());
CREATE POLICY "Only permitted users can update app_users" ON app_users FOR UPDATE TO authenticated USING (has_permission(auth.uid(), 'USER', 'UPDATE'));



-- ==========================================
-- SOURCE: supabase/phase7_profiles.sql
-- ==========================================
-- 1. Add avatar_url to employees
ALTER TABLE employees ADD COLUMN IF NOT EXISTS avatar_url text;

-- 2. Add avatar_url to app_users (to make it easily accessible in auth profiles, though not strictly required, it helps UI)
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS avatar_url text;

-- 3. Create the avatars storage bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- 4. Set up Storage RLS for avatars
-- Allow public access to view avatars
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
CREATE POLICY "Public Access" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'avatars');

-- Allow authenticated users to upload avatars
CREATE POLICY "Auth Users Upload" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK (bucket_id = 'avatars');

-- Allow users to update their own avatars
CREATE POLICY "Users Update Own" 
ON storage.objects FOR UPDATE 
TO authenticated 
USING (bucket_id = 'avatars' AND auth.uid() = owner);

-- Allow users to delete their own avatars
CREATE POLICY "Users Delete Own" 
ON storage.objects FOR DELETE 
TO authenticated 
USING (bucket_id = 'avatars' AND auth.uid() = owner);


-- ==========================================
-- SOURCE: supabase/phase7_settings.sql
-- ==========================================
-- ==========================================
-- Phase 7: Settings & Schema Extensions
-- ==========================================

-- 1. Company Settings (Key-Value Store)
CREATE TABLE IF NOT EXISTS company_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;

-- Policies for company_settings
DROP POLICY IF EXISTS "Allow public select on company_settings" ON company_settings;
DROP POLICY IF EXISTS "Allow public insert on company_settings" ON company_settings;
DROP POLICY IF EXISTS "Allow public update on company_settings" ON company_settings;
DROP POLICY IF EXISTS "Allow public delete on company_settings" ON company_settings;

CREATE POLICY "Allow public select on company_settings" ON company_settings FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on company_settings" ON company_settings FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on company_settings" ON company_settings FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on company_settings" ON company_settings FOR DELETE TO public USING (true);

-- Seed default settings
INSERT INTO company_settings (key, value) VALUES
  ('company_name', 'Sandune Construction LLC'),
  ('registration_number', 'CR-9382012'),
  ('address', '123 Business Bay, Dubai, UAE'),
  ('currency', 'INR (₹)'),
  ('date_format', 'DD/MM/YYYY'),
  ('timezone', 'UTC - Standard'),
  ('email_notifications', 'true'),
  ('in_app_alerts', 'true')
ON CONFLICT (key) DO NOTHING;

-- 2. Schema extensions for subsequent milestones
-- R15: Purchase order line items
ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS line_items jsonb DEFAULT '[]'::jsonb;

-- R19: Equipment maintenance notes
ALTER TABLE equipment ADD COLUMN IF NOT EXISTS maintenance_notes text;

-- R21: Payroll tax and deductions
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS pf_deduction numeric(10,2) DEFAULT 0;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS esi_deduction numeric(10,2) DEFAULT 0;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS tax_deduction numeric(10,2) DEFAULT 0;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS pf_pct numeric DEFAULT 12;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS esi_pct numeric DEFAULT 1.75;


-- ==========================================
-- SOURCE: supabase/phase8_hierarchy.sql
-- ==========================================
-- Phase 8: Hierarchy & Permissions Management

-- 1. Departments Table
CREATE TABLE IF NOT EXISTS public.departments (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text UNIQUE NOT NULL,
    description text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- 2. Job Roles Table
CREATE TABLE IF NOT EXISTS public.job_roles (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text NOT NULL,
    department_id uuid REFERENCES public.departments(id) ON DELETE CASCADE,
    access_level text,
    description text,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    UNIQUE(name, department_id)
);

-- 3. Role Permissions Table (replaces legacy phase6_auth_rbac role_permissions)
DROP TABLE IF EXISTS public.role_permissions CASCADE;
CREATE TABLE IF NOT EXISTS public.role_permissions (
    role_name text NOT NULL,
    menu_key text NOT NULL,
    can_access boolean DEFAULT true,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    PRIMARY KEY (role_name, menu_key)
);

-- Seed Initial Role Permissions for SUPER_ADMIN
INSERT INTO public.role_permissions (role_name, menu_key, can_access) VALUES
('SUPER_ADMIN', 'Overview', true),
('SUPER_ADMIN', 'Core HR', true),
('SUPER_ADMIN', 'Operations', true),
('SUPER_ADMIN', 'Resources', true),
('SUPER_ADMIN', 'Finance', true),
('SUPER_ADMIN', 'Settings', true)
ON CONFLICT (role_name, menu_key) DO UPDATE SET can_access = EXCLUDED.can_access;

-- Seed Initial Role Permissions for Admin
INSERT INTO public.role_permissions (role_name, menu_key, can_access) VALUES
('Admin', 'Overview', true),
('Admin', 'Core HR', true),
('Admin', 'Operations', true),
('Admin', 'Resources', true),
('Admin', 'Finance', true),
('Admin', 'Settings', true)
ON CONFLICT (role_name, menu_key) DO NOTHING;

-- Seed Initial Role Permissions for HR_MANAGER
INSERT INTO public.role_permissions (role_name, menu_key, can_access) VALUES
('HR_MANAGER', 'Overview', true),
('HR_MANAGER', 'Core HR', true),
('HR_MANAGER', 'Settings', false)
ON CONFLICT (role_name, menu_key) DO NOTHING;

-- Security & RLS
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read
CREATE POLICY "Allow read on departments" ON public.departments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow read on job_roles" ON public.job_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Allow read on role_permissions" ON public.role_permissions FOR SELECT TO authenticated USING (true);

-- Allow only SUPER_ADMIN to modify
CREATE POLICY "Allow super admin modify departments" ON public.departments FOR ALL TO authenticated 
USING (EXISTS (SELECT 1 FROM public.app_users WHERE id = auth.uid() AND role = 'SUPER_ADMIN'));

CREATE POLICY "Allow super admin modify job_roles" ON public.job_roles FOR ALL TO authenticated 
USING (EXISTS (SELECT 1 FROM public.app_users WHERE id = auth.uid() AND role = 'SUPER_ADMIN'));

CREATE POLICY "Allow super admin modify role_permissions" ON public.role_permissions FOR ALL TO authenticated 
USING (EXISTS (SELECT 1 FROM public.app_users WHERE id = auth.uid() AND role = 'SUPER_ADMIN'));


-- ==========================================
-- SOURCE: supabase/phase8_fix_rls.sql
-- ==========================================
-- Allow users to update their own employee record
CREATE POLICY "Users can update own employee record" 
ON employees FOR UPDATE 
TO authenticated 
USING (
  id = (SELECT employee_id FROM app_users WHERE auth_id = auth.uid())
);

-- Allow users to update their own app_users record
CREATE POLICY "Users can update their own profile" 
ON app_users FOR UPDATE 
TO authenticated 
USING (auth_id = auth.uid());


-- ==========================================
-- SOURCE: supabase/phase8.1_granular_permissions.sql
-- ==========================================
-- ==========================================
-- Phase 8.1: Granular Role Permissions
-- ==========================================

-- 1. Rename existing column and add new granular columns
ALTER TABLE public.role_permissions RENAME COLUMN can_access TO can_read;

ALTER TABLE public.role_permissions 
ADD COLUMN IF NOT EXISTS can_create boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS can_edit boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS can_delete boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS can_approve boolean DEFAULT false;

-- 2. Grant full permissions to SUPER_ADMIN
UPDATE public.role_permissions 
SET can_create = true, 
    can_edit = true, 
    can_delete = true, 
    can_approve = true 
WHERE role_name = 'SUPER_ADMIN';

-- 3. Grant Create/Edit to Admin for all readable modules
UPDATE public.role_permissions 
SET can_create = true, 
    can_edit = true 
WHERE role_name = 'Admin' AND can_read = true;

-- 4. Grant specific approve permissions (e.g. HR_MANAGER for Core HR)
UPDATE public.role_permissions 
SET can_create = true, 
    can_edit = true,
    can_approve = true
WHERE role_name = 'HR_MANAGER' AND menu_key = 'Core HR';


-- ==========================================
-- SOURCE: supabase/phase8.2_fix_employees_rls.sql
-- ==========================================
-- ==========================================
-- Phase 8.2: Fix Employee RLS Policies
-- ==========================================

-- 1. Enable RLS on employees (if not already)
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

-- 2. Drop any existing conflicting policies
DROP POLICY IF EXISTS "Allow public and authenticated insert on employees" ON public.employees;
DROP POLICY IF EXISTS "Enable insert for HR staff" ON public.employees;
DROP POLICY IF EXISTS "Enable update for HR staff" ON public.employees;
DROP POLICY IF EXISTS "Enable delete for HR staff" ON public.employees;

-- 3. Create granular policies based on role_permissions (Core HR module)
CREATE POLICY "Enable insert for HR staff" ON public.employees
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.app_users au
        JOIN public.role_permissions rp ON rp.role_name = au.role
        WHERE au.auth_id = auth.uid() 
          AND rp.menu_key = 'Core HR' 
          AND rp.can_create = true
    )
);

CREATE POLICY "Enable update for HR staff" ON public.employees
FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.app_users au
        JOIN public.role_permissions rp ON rp.role_name = au.role
        WHERE au.auth_id = auth.uid() 
          AND rp.menu_key = 'Core HR' 
          AND rp.can_edit = true
    )
);

CREATE POLICY "Enable delete for HR staff" ON public.employees
FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.app_users au
        JOIN public.role_permissions rp ON rp.role_name = au.role
        WHERE au.auth_id = auth.uid() 
          AND rp.menu_key = 'Core HR' 
          AND rp.can_delete = true
    )
);


-- ==========================================
-- SOURCE: supabase/phase8.3_fix_read_access.sql
-- ==========================================
-- ==========================================
-- Phase 8.3: Fix SELECT RLS for Employees & Users
-- ==========================================

-- 1. Employees: Allow all authenticated users in the company to read the employee directory
DROP POLICY IF EXISTS "Enable read access for employees" ON public.employees;
DROP POLICY IF EXISTS "Allow public and authenticated select on employees" ON public.employees;

CREATE POLICY "Enable read access for employees" ON public.employees
FOR SELECT TO authenticated USING (true);

-- 2. App Users: Allow all authenticated users to read the user directory (avoids infinite recursion)
DROP POLICY IF EXISTS "Users can read all users" ON public.app_users;
DROP POLICY IF EXISTS "Allow public select on app_users" ON public.app_users;

CREATE POLICY "Users can read all users" ON public.app_users
FOR SELECT TO authenticated USING (true);

-- 3. Also fix departments and job_roles just in case they were locked out
DROP POLICY IF EXISTS "Enable read access for departments" ON public.departments;
CREATE POLICY "Enable read access for departments" ON public.departments FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Enable read access for job_roles" ON public.job_roles;
CREATE POLICY "Enable read access for job_roles" ON public.job_roles FOR SELECT TO authenticated USING (true);


-- ==========================================
-- SOURCE: supabase/phase8.4_fix_has_permission.sql
-- ==========================================
-- ==========================================
-- Phase 8.4: Upgrade has_permission function
-- ==========================================
-- This completely bridges the gap between old RLS policies and the new Granular Permissions matrix!

CREATE OR REPLACE FUNCTION has_permission(user_auth_id uuid, req_module text, req_action text)
RETURNS boolean AS $$
DECLARE
  v_role text;
  v_has boolean;
  v_menu_key text;
BEGIN
  -- 1. Map old RLS module names to the new Sidebar Menu Keys
  IF req_module = 'USER' THEN v_menu_key := 'Core HR';
  ELSIF req_module = 'PROJECT' THEN v_menu_key := 'Operations';
  ELSIF req_module = 'AUDIT' THEN v_menu_key := 'Overview';
  ELSE v_menu_key := req_module; 
  END IF;

  -- 2. Get the logged-in user's role from app_users
  SELECT role INTO v_role FROM public.app_users WHERE auth_id = user_auth_id;
  
  -- If not found, deny
  IF v_role IS NULL THEN 
    RETURN false; 
  END IF;

  -- 3. Check the exact permission in the new role_permissions grid!
  SELECT (CASE 
    WHEN req_action = 'READ' THEN can_read
    WHEN req_action = 'CREATE' THEN can_create
    WHEN req_action = 'UPDATE' THEN can_edit
    WHEN req_action = 'DELETE' THEN can_delete
    ELSE false END) INTO v_has
  FROM public.role_permissions
  WHERE role_name = v_role AND menu_key = v_menu_key
  LIMIT 1;
  
  RETURN COALESCE(v_has, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ==========================================
-- SOURCE: supabase/phase8.5_force_select.sql
-- ==========================================
-- ==========================================
-- Phase 8.5: Ultimate RLS Read Fix
-- ==========================================

-- Employees
DROP POLICY IF EXISTS "Allow public and authenticated select on employees" ON public.employees;
DROP POLICY IF EXISTS "Enable read access for employees" ON public.employees;
DROP POLICY IF EXISTS "Employees can read their own record" ON public.employees;
DROP POLICY IF EXISTS "Allow read on employees" ON public.employees;

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow read on employees" ON public.employees FOR SELECT TO authenticated USING (true);

-- App Users
DROP POLICY IF EXISTS "Users can read all users" ON public.app_users;
DROP POLICY IF EXISTS "Allow public select on app_users" ON public.app_users;
DROP POLICY IF EXISTS "Users can read their own profile" ON public.app_users;
DROP POLICY IF EXISTS "Only permitted users can update app_users" ON public.app_users;
DROP POLICY IF EXISTS "Allow read on app_users" ON public.app_users;

ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow read on app_users" ON public.app_users FOR SELECT TO authenticated USING (true);

-- Departments
DROP POLICY IF EXISTS "Allow read on departments" ON public.departments;
DROP POLICY IF EXISTS "Enable read access for departments" ON public.departments;

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow read on departments" ON public.departments FOR SELECT TO authenticated USING (true);

-- Job Roles
DROP POLICY IF EXISTS "Allow read on job_roles" ON public.job_roles;
DROP POLICY IF EXISTS "Enable read access for job_roles" ON public.job_roles;

ALTER TABLE public.job_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow read on job_roles" ON public.job_roles FOR SELECT TO authenticated USING (true);

-- Role Permissions
DROP POLICY IF EXISTS "Allow read on role_permissions" ON public.role_permissions;
DROP POLICY IF EXISTS "Enable read access for role_permissions" ON public.role_permissions;

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow read on role_permissions" ON public.role_permissions FOR SELECT TO authenticated USING (true);


-- ==========================================
-- SOURCE: supabase/phase9_hr_documents.sql
-- ==========================================
-- ==========================================
-- Phase 9: HR Documents Management
-- ==========================================

-- 1. Create hr_documents table
CREATE TABLE IF NOT EXISTS public.hr_documents (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    employee_id uuid REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
    parent_id uuid REFERENCES public.hr_documents(id) ON DELETE CASCADE,
    name text NOT NULL,
    type text NOT NULL CHECK (type IN ('folder', 'file')),
    file_url text,
    file_size bigint,
    content_type text,
    created_at timestamptz DEFAULT now(),
    created_by uuid REFERENCES public.app_users(id) ON DELETE SET NULL
);

-- 2. Add RLS to hr_documents
ALTER TABLE public.hr_documents ENABLE ROW LEVEL SECURITY;

-- Read policy: accessible if user has Core HR read access, or if they are reading their own documents
CREATE POLICY "Enable read for HR and owners" ON public.hr_documents
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.app_users au
        JOIN public.role_permissions rp ON rp.role_name = au.role
        WHERE au.auth_id = auth.uid() AND rp.menu_key = 'Core HR' AND rp.can_read = true
    )
    OR employee_id = (SELECT e.id FROM public.employees e JOIN public.app_users au ON au.employee_id = e.id WHERE au.auth_id = auth.uid())
);

-- Write policies: Core HR can edit/create/delete
CREATE POLICY "Enable insert for HR" ON public.hr_documents FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.app_users au
        JOIN public.role_permissions rp ON rp.role_name = au.role
        WHERE au.auth_id = auth.uid() AND rp.menu_key = 'Core HR' AND rp.can_create = true
    )
);

CREATE POLICY "Enable update for HR" ON public.hr_documents FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.app_users au
        JOIN public.role_permissions rp ON rp.role_name = au.role
        WHERE au.auth_id = auth.uid() AND rp.menu_key = 'Core HR' AND rp.can_edit = true
    )
);

CREATE POLICY "Enable delete for HR" ON public.hr_documents FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.app_users au
        JOIN public.role_permissions rp ON rp.role_name = au.role
        WHERE au.auth_id = auth.uid() AND rp.menu_key = 'Core HR' AND rp.can_delete = true
    )
);

-- 3. Supabase Storage Bucket setup
INSERT INTO storage.buckets (id, name, public) 
VALUES ('hr_documents', 'hr_documents', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS (Allow all authenticated users to read/write for now, real restrictions can be added later)
DROP POLICY IF EXISTS "Public Access hr_documents" ON storage.objects;
CREATE POLICY "Public Access hr_documents" ON storage.objects FOR SELECT TO public USING (bucket_id = 'hr_documents');
CREATE POLICY "Auth Insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'hr_documents');
CREATE POLICY "Auth Update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'hr_documents');
CREATE POLICY "Auth Delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'hr_documents');


-- ==========================================
-- SOURCE: supabase/phase9_fix_rls.sql
-- ==========================================
ALTER TABLE public.hr_documents DISABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable read for HR and owners" ON public.hr_documents;
DROP POLICY IF EXISTS "Enable insert for HR" ON public.hr_documents;
DROP POLICY IF EXISTS "Enable update for HR" ON public.hr_documents;
DROP POLICY IF EXISTS "Enable delete for HR" ON public.hr_documents;

ALTER TABLE public.hr_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable read all" ON public.hr_documents FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable insert all" ON public.hr_documents FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Enable update all" ON public.hr_documents FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Enable delete all" ON public.hr_documents FOR DELETE TO authenticated USING (true);


-- ==========================================
-- SOURCE: supabase/phase10_company_documents.sql
-- ==========================================
-- ==========================================
-- Phase 10: Company Documents Management
-- ==========================================

-- 1. Create company_documents table
CREATE TABLE IF NOT EXISTS public.company_documents (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    parent_id uuid REFERENCES public.company_documents(id) ON DELETE CASCADE,
    name text NOT NULL,
    type text NOT NULL CHECK (type IN ('folder', 'file')),
    file_url text,
    file_size bigint,
    content_type text,
    created_at timestamptz DEFAULT now(),
    created_by uuid REFERENCES public.app_users(id) ON DELETE SET NULL
);

-- 2. Add RLS to company_documents
ALTER TABLE public.company_documents ENABLE ROW LEVEL SECURITY;

-- Create policies that allow 'public' requests to bypass the missing Next.js token
-- (Same workaround as HR documents so file uploads from browser work instantly)
CREATE POLICY "Enable read anon" ON public.company_documents FOR SELECT TO public USING (true);
CREATE POLICY "Enable insert anon" ON public.company_documents FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Enable update anon" ON public.company_documents FOR UPDATE TO public USING (true);
CREATE POLICY "Enable delete anon" ON public.company_documents FOR DELETE TO public USING (true);

-- 3. Supabase Storage Bucket setup
INSERT INTO storage.buckets (id, name, public) 
VALUES ('company_documents', 'company_documents', true)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS (Allow public to bypass Next.js token issue)
DROP POLICY IF EXISTS "Company Docs Auth Insert" ON storage.objects;
DROP POLICY IF EXISTS "Company Docs Auth Update" ON storage.objects;
DROP POLICY IF EXISTS "Company Docs Auth Delete" ON storage.objects;

CREATE POLICY "Company Docs Auth Insert" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'company_documents');
CREATE POLICY "Company Docs Auth Update" ON storage.objects FOR UPDATE TO public USING (bucket_id = 'company_documents');
CREATE POLICY "Company Docs Auth Delete" ON storage.objects FOR DELETE TO public USING (bucket_id = 'company_documents');


-- ==========================================
-- SOURCE: supabase/phase11_fix_employees_rls.sql
-- ==========================================
DROP POLICY IF EXISTS "Enable read for all users" ON public.employees;
DROP POLICY IF EXISTS "Enable insert for HR and Admin" ON public.employees;
DROP POLICY IF EXISTS "Enable update for HR and Admin" ON public.employees;

CREATE POLICY "Enable read anon" ON public.employees FOR SELECT TO public USING (true);
CREATE POLICY "Enable insert anon" ON public.employees FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Enable update anon" ON public.employees FOR UPDATE TO public USING (true);
CREATE POLICY "Enable delete anon" ON public.employees FOR DELETE TO public USING (true);


-- ==========================================
-- SOURCE: supabase/phase12_procurement.sql
-- ==========================================
-- ==========================================
-- Phase 12: Procurement Improvements
-- ==========================================

-- 1. Add fields for tax, freight, and discount
ALTER TABLE public.purchase_orders 
ADD COLUMN IF NOT EXISTS tax_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS freight_amount numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS discount_amount numeric DEFAULT 0;

-- 2. Migrate existing statuses if needed
UPDATE public.purchase_orders SET status = 'Ordered' WHERE status = 'Sent';
UPDATE public.purchase_orders SET status = 'Received' WHERE status = 'Delivered';

-- Note: Ensure we don't break existing data; total_amount was already there.


-- ==========================================
-- SOURCE: supabase/phase13_approval_workflows.sql
-- ==========================================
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


-- ==========================================
-- SOURCE: supabase/phase13_leave_enforcement.sql
-- ==========================================
-- ==========================================
-- Phase 13.5: Enforce Workflows on Leave
-- ==========================================

-- Add the tracking column to leave_requests
ALTER TABLE public.leave_requests
ADD COLUMN IF NOT EXISTS current_approval_step integer DEFAULT 1;

-- Ensure pending requests start at step 1
UPDATE public.leave_requests
SET current_approval_step = 1
WHERE status = 'Pending' AND current_approval_step IS NULL;


-- ==========================================
-- SOURCE: supabase/attendance_audit.sql
-- ==========================================
-- Attendance audit log table for tracking every change
CREATE TABLE IF NOT EXISTS attendance_audit_log (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  attendance_id uuid REFERENCES attendance(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  date date NOT NULL,
  previous_status text,
  new_status text NOT NULL,
  changed_by text NOT NULL DEFAULT 'Admin',
  reason text,
  remarks text,
  changed_at timestamptz DEFAULT now()
);

ALTER TABLE attendance_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public select on attendance_audit_log" ON attendance_audit_log;
DROP POLICY IF EXISTS "Allow public insert on attendance_audit_log" ON attendance_audit_log;

CREATE POLICY "Allow public select on attendance_audit_log" ON attendance_audit_log FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on attendance_audit_log" ON attendance_audit_log FOR INSERT TO public WITH CHECK (true);

-- Add check_in_time and check_out_time to attendance if not present
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS marked_by text DEFAULT 'Admin';
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS remarks text;


-- ==========================================
-- SOURCE: supabase/projects_payroll.sql
-- ==========================================
-- ==========================================
-- Projects & Tasks Schema
-- ==========================================

CREATE TABLE IF NOT EXISTS projects (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_code text UNIQUE,
  name text NOT NULL,
  client text,
  description text,
  status text NOT NULL DEFAULT 'Planning',
  completion_pct integer DEFAULT 0 CHECK (completion_pct BETWEEN 0 AND 100),
  start_date date,
  end_date date,
  budget numeric,
  spent numeric DEFAULT 0,
  location text,
  manager_id uuid REFERENCES employees(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  assigned_to uuid REFERENCES employees(id),
  status text NOT NULL DEFAULT 'To Do',
  priority text NOT NULL DEFAULT 'Medium',
  due_date date,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- ==========================================
-- Payroll Schema
-- ==========================================

CREATE TABLE IF NOT EXISTS payroll_runs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  period_month integer NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  period_year integer NOT NULL,
  working_days integer DEFAULT 26,
  present_days integer DEFAULT 0,
  absent_days integer DEFAULT 0,
  leave_days integer DEFAULT 0,
  half_days integer DEFAULT 0,
  on_duty_days integer DEFAULT 0,
  gross_salary numeric DEFAULT 0,
  absent_deduction numeric DEFAULT 0,
  half_day_deduction numeric DEFAULT 0,
  net_salary numeric DEFAULT 0,
  status text DEFAULT 'Draft',
  remarks text,
  generated_by text DEFAULT 'Admin',
  generated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, period_month, period_year)
);

-- ==========================================
-- RLS Policies
-- ==========================================

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public select on projects" ON projects;
DROP POLICY IF EXISTS "Allow public insert on projects" ON projects;
DROP POLICY IF EXISTS "Allow public update on projects" ON projects;
DROP POLICY IF EXISTS "Allow public delete on projects" ON projects;

CREATE POLICY "Allow public select on projects" ON projects FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on projects" ON projects FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on projects" ON projects FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on projects" ON projects FOR DELETE TO public USING (true);

DROP POLICY IF EXISTS "Allow public select on tasks" ON tasks;
DROP POLICY IF EXISTS "Allow public insert on tasks" ON tasks;
DROP POLICY IF EXISTS "Allow public update on tasks" ON tasks;
DROP POLICY IF EXISTS "Allow public delete on tasks" ON tasks;

CREATE POLICY "Allow public select on tasks" ON tasks FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on tasks" ON tasks FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on tasks" ON tasks FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on tasks" ON tasks FOR DELETE TO public USING (true);

DROP POLICY IF EXISTS "Allow public select on payroll_runs" ON payroll_runs;
DROP POLICY IF EXISTS "Allow public insert on payroll_runs" ON payroll_runs;
DROP POLICY IF EXISTS "Allow public update on payroll_runs" ON payroll_runs;

CREATE POLICY "Allow public select on payroll_runs" ON payroll_runs FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on payroll_runs" ON payroll_runs FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on payroll_runs" ON payroll_runs FOR UPDATE TO public USING (true) WITH CHECK (true);

-- ==========================================
-- Seed Data
-- ==========================================

INSERT INTO projects (project_code, name, client, description, status, completion_pct, start_date, end_date, budget, location)
VALUES
  ('PRJ-001', 'Skyline Tower', 'Apex Developers', '32-floor residential tower in downtown', 'Active', 45, '2025-01-10', '2027-06-30', 12500000, 'Downtown City Center'),
  ('PRJ-002', 'Ocean View Residences', 'BlueWater Co', 'Luxury beachfront villa complex', 'Planning', 5, '2026-03-01', '2028-12-31', 8700000, 'Coastal District'),
  ('PRJ-003', 'Metro Station Renovation', 'City Transit Authority', 'Full renovation of 3 metro stations', 'Delayed', 78, '2024-06-15', '2026-09-30', 5200000, 'Central Metro Line')
ON CONFLICT DO NOTHING;


-- ==========================================
