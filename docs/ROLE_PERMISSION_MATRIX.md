# Role-Permission Matrix (Phase 0, Task d)

Mapped to the **existing** `roles`, `permissions`, and `role_permissions` tables (`supabase/phase6_auth_rbac.sql`, `phase8_hierarchy.sql`, `phase8.1_granular_permissions.sql`) and `has_permission(user_auth_id, req_module, req_action)`.

## Roles -> Module Permissions

| Role | `projects` | `boq` / `budgets` | `procurement` (PR/PO/GRN) | `inventory` | `site_reports` | `finance` / `expenses` | `payroll` / `hr` | `settings` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** | `view_all`, `create`, `edit`, `manage` | `view`, `create`, `edit`, `approve`, `view_rates` | `view`, `create`, `approve`, `post`, `view_rates` | `view`, `receive`, `issue` | `view`, `create`, `edit` | `view`, `create`, `approve`, `post` | `view`, `create`, `approve`, `post` | `view`, `edit`, `manage` |
| **Project Manager** | `view`, `edit`, `manage` (project-scoped) | `view`, `create`, `edit`, `approve`, `view_rates` | `view`, `create`, `approve` (within threshold), `view_rates` | `view`, `receive`, `issue` | `view`, `create`, `edit` | `view`, `approve` (project-scoped) | — (isolated) | — |
| **Quantity Surveyor / Cost Engineer** | `view` (project-scoped) | `view`, `create`, `edit`, `view_rates` | `view`, `create`, `view_rates` | `view` | `view` | `view` | — | — |
| **Site Engineer** | `view` (project-scoped) | `view` (quantities only, **no `view_rates`**) | `view`, `create` (PR & GRN only, **no `view_rates`**) | `view`, `receive`, `issue` | `view`, `create`, `edit` | — | — | — |
| **Procurement Officer** | `view` (project-scoped) | `view` (quantities only) | `view`, `create`, `edit`, `view_rates` | `view`, `receive` | — | `view` (3-way match) | — | — |
| **Finance / Accounts** | `view_all` | `view`, `view_rates` | `view`, `post`, `view_rates` | `view` | — | `view`, `create`, `approve`, `post` | `view`, `create`, `approve`, `post` | — |

## Notes
- **No second role system**: All checks use `public.has_permission(auth.uid(), '<module>', '<action>')` combined with `public.is_project_member(project_id)` for project-scoped tables.
- **Rate visibility**: `view_rates` is a separate permission from row visibility (`view`) so site staff see quantities without unit rates/costs.
