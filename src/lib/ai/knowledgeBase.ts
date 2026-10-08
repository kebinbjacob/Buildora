export interface RouteInfo {
  name: string;
  category: string;
  href: string;
  icon?: string;
  description: string;
  keywords: string[];
  requiredRoles?: string[];
  actions?: string[];
  tips?: string;
}

export interface WorkflowGuide {
  title: string;
  category: string;
  keywords: string[];
  steps: string[];
  targetRoute?: string;
  requiredRole?: string;
}

export const SYSTEM_ROUTES: RouteInfo[] = [
  // Overview
  {
    name: "Dashboard",
    category: "Overview",
    href: "/",
    icon: "📊",
    description: "The main control center. Shows live high-level metrics: total employees, active projects, safety incidents, and recent approvals.",
    keywords: ["home", "dashboard", "main page", "overview", "metrics", "stats", "kpi"],
    actions: ["View company wide stats", "See pending approvals shortcut", "Quick glance at recent activity"],
    tips: "Your dashboard widgets are dynamically filtered based on your role."
  },

  // Core HR
  {
    name: "Employees Directory",
    category: "Core HR",
    href: "/employees",
    icon: "👥",
    description: "Master list of all staff members, their departments, roles, and joining details.",
    keywords: ["employee list", "staff", "workers", "team", "personnel", "directory", "hr"],
    actions: ["Search for an employee", "View employee profile details", "Filter staff by department"],
    tips: "Click on any employee row to see their detailed personnel file."
  },
  {
    name: "Add Employee",
    category: "Core HR",
    href: "/employees/new",
    icon: "➕",
    description: "Form to onboard and register a new employee into the system.",
    keywords: ["add employee", "new hire", "onboard", "create employee", "register staff"],
    requiredRoles: ["SUPER_ADMIN", "ADMIN", "HR_MANAGER"],
    actions: ["Input new employee details", "Assign initial salary and department"],
    tips: "Employee IDs (e.g. EMP-000042) are generated automatically upon saving."
  },
  {
    name: "Attendance",
    category: "Core HR",
    href: "/attendance",
    icon: "⏱️",
    description: "Daily timesheet logging. Mark employees as present, absent, or late.",
    keywords: ["attendance", "timesheet", "clock in", "present", "absent", "daily log"],
    actions: ["Mark daily attendance", "Log clock-in/out times", "Bulk mark unmarked as absent"],
    tips: "Use the 'Auto-close Day' button to instantly mark all remaining empty slots as absent at the end of the shift."
  },
  {
    name: "Leave Requests",
    category: "Core HR",
    href: "/leave",
    icon: "✈️",
    description: "Review, approve, or reject employee leave and vacation requests.",
    keywords: ["leave", "vacation", "time off", "holiday", "approvals", "pending leave", "sick leave"],
    actions: ["Approve/Reject leave applications", "View leave history"],
    tips: "Approving a request will automatically deduct the days from the employee's leave balance."
  },
  {
    name: "Leave Balances",
    category: "Core HR",
    href: "/leave/balances",
    icon: "⚖️",
    description: "View and manually adjust the remaining allowed leave days per employee.",
    keywords: ["leave balance", "remaining leave", "vacation days", "sick days left", "allowance"],
    actions: ["Check remaining leave quota", "Adjust employee leave limits"],
    tips: "Balances are automatically decremented when a leave request is approved."
  },
  {
    name: "HR Documents",
    category: "Core HR",
    href: "/documents",
    icon: "📁",
    description: "Employee-specific document storage (contracts, IDs, certifications).",
    keywords: ["employee documents", "hr documents", "contracts", "id copies", "certifications", "personnel files"],
    actions: ["Upload employee contracts", "Create personnel sub-folders", "Download HR files"],
    tips: "Files uploaded here are strictly organized under individual employee folders."
  },

  // Operations
  {
    name: "Projects",
    category: "Operations",
    href: "/projects",
    icon: "🏗️",
    description: "Active construction and internal projects tracking. Includes budgets, client links, and automated completion %.",
    keywords: ["projects", "sites", "construction", "active projects", "project list", "jobs"],
    actions: ["View project statuses", "Check automated completion percentage", "Link project to client"],
    tips: "Completion percentage is calculated automatically based on the ratio of completed tasks to total tasks."
  },
  {
    name: "Tasks",
    category: "Operations",
    href: "/tasks",
    icon: "📋",
    description: "Detailed task list across all projects. Includes assignment, priority, status, and deadlines.",
    keywords: ["tasks", "todo", "assignments", "work items", "deadlines", "jobs"],
    actions: ["Assign tasks to employees", "Update task status", "Edit task deadlines"],
    tips: "You can toggle to the Kanban Board view for a visual workflow representation."
  },
  {
    name: "Site Reports",
    category: "Operations",
    href: "/reports/site",
    icon: "📝",
    description: "Daily logging of site progress, weather conditions, manpower, and critical blockers.",
    keywords: ["site report", "daily report", "progress report", "weather log", "blockers", "site log"],
    actions: ["Log daily site progress", "Report site blockers", "Track weather impacts"],
    tips: "Consistent daily logging helps project managers identify scope creep and delays early."
  },
  {
    name: "Safety Incidents",
    category: "Operations",
    href: "/safety",
    icon: "🛡️",
    description: "Log and track workplace accidents, near-misses, and safety compliance issues.",
    keywords: ["safety", "incidents", "accidents", "hazards", "near miss", "osha", "compliance", "injuries"],
    actions: ["Report a safety incident", "Track open safety investigations", "Review incident severity metrics"],
    tips: "High severity incidents are highlighted at the top of the safety dashboard."
  },

  // Resources
  {
    name: "Materials",
    category: "Resources",
    href: "/materials",
    icon: "🧱",
    description: "Inventory tracking for construction materials (cement, steel, etc.) with reorder level alerts.",
    keywords: ["materials", "inventory", "stock", "cement", "supplies", "warehouse", "reorder"],
    actions: ["Check material stock", "Update inventory levels", "Identify low-stock items"],
    tips: "Items falling below their reorder level are automatically flagged on the main dashboard."
  },
  {
    name: "Equipment",
    category: "Resources",
    href: "/equipment",
    icon: "🚜",
    description: "Fleet and heavy machinery tracking, including allocation status and maintenance logs.",
    keywords: ["equipment", "machinery", "vehicles", "assets", "tools", "fleet", "maintenance"],
    actions: ["Check equipment availability", "Log maintenance notes", "Assign equipment to project"],
    tips: "Keep maintenance notes updated to prevent unexpected breakdowns on site."
  },
  {
    name: "Procurement",
    category: "Resources",
    href: "/procurement",
    icon: "🛒",
    description: "Purchase Order (PO) generation, approval, and tracking with multiple line items.",
    keywords: ["procurement", "purchase orders", "po", "buying", "purchasing", "orders", "requisitions"],
    actions: ["Create new Purchase Order", "Add line items to PO", "Approve pending POs"],
    tips: "PO totals are auto-calculated as you add individual line items."
  },

  // CRM & Entities
  {
    name: "Clients",
    category: "CRM & Entities",
    href: "/clients",
    icon: "🤝",
    description: "Directory of clients and customers associated with your projects.",
    keywords: ["client", "clients", "customers", "client list", "client directory", "accounts"],
    actions: ["Add client", "View client contracts", "Inspect client projects"],
    tips: "You can view all past and current projects linked to each client."
  },
  {
    name: "Contractors",
    category: "CRM & Entities",
    href: "/contractors",
    icon: "👷",
    description: "Subcontractor database, specialized trades, contract scopes, and performance ratings.",
    keywords: ["contractor", "contractors", "subcontractors", "sub contractors", "trades"],
    actions: ["Register contractor", "Assign project scope", "Track contractor invoices"],
    tips: "Store specialty licenses and compliance certificates with each contractor."
  },
  {
    name: "Vendors",
    category: "CRM & Entities",
    href: "/vendors",
    icon: "🏢",
    description: "Material suppliers and service providers, GST/tax IDs, payment terms, and catalogues.",
    keywords: ["vendor", "vendors", "suppliers", "supplier list", "vendor list", "dealers"],
    actions: ["Add vendor", "Check vendor terms", "Link vendor to procurement orders"],
    tips: "Used directly when raising Purchase Orders in the Procurement module."
  },

  // Finance & Admin
  {
    name: "Expenses",
    category: "Finance & Admin",
    href: "/expenses",
    icon: "💸",
    description: "Expense tracking, receipt uploads, project cost allocation, and reimbursement approvals.",
    keywords: ["expenses", "expense claim", "reimbursement", "bills", "spending", "receipts", "costs", "claims"],
    actions: ["Submit expense claim", "Upload receipts", "Approve employee expenses"],
    tips: "Tag each expense with a project ID to accurately track project burn rate."
  },
  {
    name: "Payroll",
    category: "Finance & Admin",
    href: "/payroll",
    icon: "💰",
    description: "Monthly payroll processing, basic pay, overtime, attendance deductions, and payslip generation.",
    keywords: ["payroll", "salary", "salaries", "payslip", "wages", "compensation", "payout"],
    requiredRoles: ["SUPER_ADMIN", "ADMIN", "HR_MANAGER"],
    actions: ["Generate monthly payroll", "Review salary deductions", "Download payslips"],
    tips: "Run payroll after verifying attendance timesheets and approved leave requests."
  },
  {
    name: "Company Documents",
    category: "Finance & Admin",
    href: "/admin/documents",
    icon: "📁",
    description: "Global repository for company-wide files, policies, letterheads, and tax certificates.",
    keywords: ["company documents", "policies", "global files", "templates", "admin documents"],
    requiredRoles: ["SUPER_ADMIN", "ADMIN"],
    actions: ["Upload company policies", "Create organizational folders", "Download blank templates"],
    tips: "These files are accessible only by Admins, unlike employee-specific HR documents."
  },
  {
    name: "Company Profile",
    category: "Finance & Admin",
    href: "/settings",
    icon: "⚙️",
    description: "Company organization details, tax numbers, corporate address, and currency settings.",
    keywords: ["company settings", "company profile", "organization", "company info", "settings"],
    requiredRoles: ["SUPER_ADMIN", "ADMIN"],
    actions: ["Update company info", "Set fiscal year", "Configure tax defaults"],
    tips: "These details appear automatically on generated purchase orders and payslips."
  },
  {
    name: "User Roles & Access",
    category: "Finance & Admin",
    href: "/settings/users",
    icon: "🔑",
    description: "Super Admin portal to manage system logins, assign RBAC roles, and activate/suspend users.",
    keywords: ["user roles", "user management", "users", "roles", "rbac", "permissions", "create user", "admin users", "manage users"],
    requiredRoles: ["SUPER_ADMIN", "ADMIN"],
    actions: ["Add new system user", "Assign RBAC role", "Suspend/activate user logins", "Reset access"],
    tips: "Restricted strictly to Super Admins and Admins. Only users linked to employees can log in."
  },
  {
    name: "Preferences",
    category: "Finance & Admin",
    href: "/settings/preferences",
    icon: "🎛️",
    description: "System-wide preferences, notifications, theme toggles, and regional date formats.",
    keywords: ["preferences", "system preferences", "notifications", "regional settings", "theme"],
    actions: ["Configure notification alerts", "Set date format", "Adjust display options"],
    tips: "Preferences apply to your user session and system alerts."
  },

  // Account
  {
    name: "My Profile",
    category: "Account",
    href: "/profile",
    icon: "👤",
    description: "Personal user profile page to upload avatar, change password, and update contact details.",
    keywords: ["profile", "my profile", "account", "change password", "profile picture", "avatar", "update phone", "my details"],
    actions: ["Upload profile picture", "Update phone & title", "Change login password"],
    tips: "Click on your avatar or name in the top right navbar anytime to access your profile."
  }
];

export const WORKFLOW_GUIDES: WorkflowGuide[] = [
  {
    title: "How to Add a New Employee",
    category: "Core HR",
    keywords: ["how to add employee", "new employee guide", "onboard employee", "create employee step"],
    targetRoute: "/employees/new",
    requiredRole: "HR_MANAGER",
    steps: [
      "Navigate to **Core HR &rarr; Employees &rarr; Add Employee** (or click the button below).",
      "Enter the employee's **Full Name**, **Email**, and **Phone Number**.",
      "Select their **Department** (e.g. Engineering, Management, Operations).",
      "Set their **Job Title**, **Starting Salary**, and **Joining Date**.",
      "Click **Save Employee**. The system will automatically generate a sequential Employee ID (e.g. `EMP-000001`).",
      "Optional: Go to **Settings &rarr; User Roles** if you wish to grant them system login access."
    ]
  },
  {
    title: "How to Apply for Leave",
    category: "Core HR",
    keywords: ["how to apply leave", "leave application steps", "take vacation", "request time off"],
    targetRoute: "/leave/apply",
    steps: [
      "Go to **Core HR &rarr; Leave &rarr; Apply Leave**.",
      "Check your remaining leave balance in **Balances** tab if needed.",
      "Select the **Leave Type** (Casual Leave, Sick Leave, or Paid Leave).",
      "Pick your **Start Date** and **End Date**.",
      "Provide a clear **Reason for Leave**.",
      "Click **Submit Application**. Your manager will be notified for review."
    ]
  },
  {
    title: "How to Create and Track a Project",
    category: "Operations",
    keywords: ["how to create project", "new project guide", "start construction project", "project setup steps"],
    targetRoute: "/projects/new",
    requiredRole: "PROJECT_MANAGER",
    steps: [
      "Go to **Operations &rarr; Projects &rarr; Create Project**.",
      "Enter the **Project Title**, **Site Location**, and assign a **Client**.",
      "Set the **Budget Limit** and target **Start/End Dates**.",
      "Assign a **Project Manager**.",
      "Click **Create Project**. Once created, open the project to assign tasks, equipment, and track material requests."
    ]
  },
  {
    title: "How to Change Your Password or Profile Picture",
    category: "Account",
    keywords: ["how to change password", "change profile picture", "update avatar", "edit profile guide"],
    targetRoute: "/profile",
    steps: [
      "Click your avatar/name in the top-right Navbar or open **My Profile**.",
      "To change your picture: Click on the circular avatar and upload any image file.",
      "To update your details: Modify your phone or title and click **Save Changes**.",
      "To change your password: Scroll to **Security & Password**, enter your new password twice, and click **Update Password**."
    ]
  },
  {
    title: "How to Process Monthly Payroll",
    category: "Finance & Admin",
    keywords: ["how to process payroll", "run payroll guide", "salary payout steps", "generate payslips"],
    targetRoute: "/payroll",
    requiredRole: "HR_MANAGER",
    steps: [
      "First, review all **Attendance Timesheets** and approved **Leave Requests** for the month.",
      "Navigate to **Finance & Admin &rarr; Payroll**.",
      "Select the **Pay Period / Month** and click **Calculate Payroll**.",
      "Review calculated basic salary, overtime additions, and absence deductions.",
      "Click **Approve & Generate Payslips**."
    ]
  }
];