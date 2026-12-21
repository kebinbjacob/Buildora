'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/context/AuthContext';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Building2,
  Ruler,
  TrendingUp,
  FileSignature,
  ReceiptIndianRupee,
  CheckSquare,
  CalendarRange,
  ClipboardList,
  ShieldCheck,
  Boxes,
  Truck,
  ShoppingCart,
  Handshake,
  HardHat,
  Store,
  Users,
  Clock,
  Plane,
  CalendarDays,
  FolderOpen,
  Wallet,
  Banknote,
  KeyRound,
  Settings,
  ChevronDown,
  LogOut,
} from 'lucide-react';
import { getRolePermissions, RolePermission } from '@/lib/services/hierarchyService';
import { BuildoraLogo } from './ui/BuildoraLogo';
import styles from './Sidebar.module.css';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavSubItem {
  name: string;
  href: string;
  superAdminOnly?: boolean;
}

interface NavItem {
  name: string;
  href?: string;
  icon: React.ReactNode;
  subItems?: NavSubItem[];
  adminOnly?: boolean;
  superAdminOnly?: boolean;
}

interface NavGroup {
  title: string;
  permKey: string;
  items: NavItem[];
}

const ICON_PROPS = { size: 16, strokeWidth: 1.8 };

const navGroups: NavGroup[] = [
  {
    title: 'Overview',
    permKey: 'Overview',
    items: [
      { name: 'Dashboard', href: '/', icon: <LayoutDashboard {...ICON_PROPS} /> },
      {
        name: 'Projects',
        icon: <Building2 {...ICON_PROPS} />,
        subItems: [
          { name: 'Active Projects', href: '/projects' },
          { name: 'Create Project', href: '/projects/new' },
        ],
      },
    ],
  },
  {
    title: 'Cost & Commercial',
    permKey: 'Operations',
    items: [
      { name: 'BOQ', href: '/boq', icon: <Ruler {...ICON_PROPS} /> },
      { name: 'Cost vs Budget', href: '/cost-control', icon: <TrendingUp {...ICON_PROPS} /> },
      { name: 'Subcontracts', href: '/subcontracts', icon: <FileSignature {...ICON_PROPS} /> },
      { name: 'Client Billing', href: '/billing', icon: <ReceiptIndianRupee {...ICON_PROPS} /> },
    ],
  },
  {
    title: 'Site & Execution',
    permKey: 'Operations',
    items: [
      {
        name: 'Tasks',
        icon: <CheckSquare {...ICON_PROPS} />,
        subItems: [
          { name: 'All Tasks', href: '/tasks' },
          { name: 'Kanban Board', href: '/tasks/board' },
        ],
      },
      { name: 'Planning & NCR', href: '/planning', icon: <CalendarRange {...ICON_PROPS} /> },
      { name: 'Daily Reports', href: '/reports/site', icon: <ClipboardList {...ICON_PROPS} /> },
      { name: 'Safety', href: '/safety', icon: <ShieldCheck {...ICON_PROPS} /> },
    ],
  },
  {
    title: 'Supply Chain',
    permKey: 'Resources',
    items: [
      { name: 'Materials', href: '/materials', icon: <Boxes {...ICON_PROPS} /> },
      { name: 'Equipment', href: '/equipment', icon: <Truck {...ICON_PROPS} /> },
      { name: 'Procurement', href: '/procurement', icon: <ShoppingCart {...ICON_PROPS} /> },
      { name: 'Clients', href: '/clients', icon: <Handshake {...ICON_PROPS} /> },
      { name: 'Contractors', href: '/contractors', icon: <HardHat {...ICON_PROPS} /> },
      { name: 'Vendors', href: '/vendors', icon: <Store {...ICON_PROPS} /> },
    ],
  },
  {
    title: 'Core HR',
    permKey: 'Core HR',
    items: [
      {
        name: 'Employees',
        icon: <Users {...ICON_PROPS} />,
        subItems: [
          { name: 'Directory', href: '/employees' },
          { name: 'Add Employee', href: '/employees/new' },
        ],
      },
      {
        name: 'Attendance',
        icon: <Clock {...ICON_PROPS} />,
        subItems: [
          { name: 'Daily Attendance', href: '/attendance' },
          { name: 'Timesheets', href: '/attendance/timesheets' },
          { name: 'Corrections', href: '/attendance/corrections' },
          { name: 'Reports', href: '/attendance/reports' },
        ],
      },
      {
        name: 'Leave',
        icon: <Plane {...ICON_PROPS} />,
        subItems: [
          { name: 'Leave Requests', href: '/leave' },
          { name: 'Apply Leave', href: '/leave/apply' },
          { name: 'Balances', href: '/leave/balances' },
        ],
      },
      {
        name: 'Shifts & Schedules',
        icon: <CalendarDays {...ICON_PROPS} />,
        subItems: [
          { name: 'Shift Plans', href: '/shifts' },
          { name: 'Schedules', href: '/shifts/schedules' },
        ],
      },
      {
        name: 'Documents',
        icon: <FolderOpen {...ICON_PROPS} />,
        subItems: [{ name: 'Employee Records', href: '/documents' }],
      },
    ],
  },
  {
    title: 'Finance & Admin',
    permKey: 'Finance',
    items: [
      { name: 'Expenses', href: '/expenses', icon: <Wallet {...ICON_PROPS} /> },
      { name: 'Payroll', href: '/payroll', icon: <Banknote {...ICON_PROPS} /> },
      { name: 'User Management', href: '/settings/users', icon: <KeyRound {...ICON_PROPS} />, adminOnly: true },
      {
        name: 'Company Documents',
        icon: <FolderOpen {...ICON_PROPS} />,
        subItems: [{ name: 'Company Files', href: '/admin/documents' }],
        adminOnly: true,
      },
      {
        name: 'Settings',
        icon: <Settings {...ICON_PROPS} />,
        subItems: [
          { name: 'Company Profile', href: '/settings' },
          { name: 'Preferences', href: '/settings/preferences' },
          { name: 'Hierarchy Mgmt', href: '/settings/hierarchy', superAdminOnly: true },
          { name: 'Approval Workflows', href: '/settings/approvals', superAdminOnly: true },
        ],
      },
    ],
  },
];

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [openSubMenus, setOpenSubMenus] = useState<Record<string, boolean>>({});
  const [permissions, setPermissions] = useState<RolePermission[]>([]);

  useEffect(() => {
    if (user?.role) {
      getRolePermissions().then((perms) => {
        setPermissions(perms.filter((p) => p.role_name === user.role));
      });
    }
  }, [user?.role]);

  useEffect(() => {
    const newOpenState: Record<string, boolean> = {};
    navGroups.forEach((group) => {
      group.items.forEach((item) => {
        if (item.subItems?.some((sub) => pathname === sub.href)) {
          newOpenState[item.name] = true;
        }
      });
    });
    setOpenSubMenus((prev) => ({ ...prev, ...newOpenState }));
  }, [pathname]);

  const toggleSubMenu = (name: string) => {
    setOpenSubMenus((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <>
      {isOpen && <div className={styles.mobileOverlay} onClick={onClose} />}
      <aside className={`${styles.sidebar} ${isOpen ? styles.open : ''}`}>
        <div className={styles.logo}>
          <BuildoraLogo size={36} variant="dark" />
          <div className={styles.logoText}>
            <h2>Buildora ERP</h2>
            <span className={styles.logoSub}>by AppMatix Solutions</span>
          </div>
        </div>

        <div className={styles.navScrollArea}>
          {navGroups.map((group) => {
            const perm = permissions.find((p) => p.menu_key === group.permKey);
            if (perm && !perm.can_read) return null;

            return (
              <div key={group.title} className={styles.navGroup}>
                <h3 className={styles.groupTitle}>{group.title}</h3>
                <nav className={styles.nav}>
                  {group.items.map((item) => {
                    if (item.adminOnly && !['Admin', 'SUPER_ADMIN', 'ADMIN'].includes(user?.role || '')) return null;
                    if (item.superAdminOnly && user?.role !== 'SUPER_ADMIN') return null;

                    const hasSubItems = !!item.subItems;
                    const isActive = item.href
                      ? pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
                      : hasSubItems && item.subItems?.some((sub) => pathname === sub.href);

                    const isSubOpen = !!openSubMenus[item.name];

                    return (
                      <div key={item.name} className={styles.navItemWrapper}>
                        {hasSubItems ? (
                          <button
                            type="button"
                            className={`${styles.navItem} ${styles.navItemButton} ${isActive ? styles.active : ''}`}
                            onClick={() => toggleSubMenu(item.name)}
                          >
                            <span className={styles.icon}>{item.icon}</span>
                            <span>{item.name}</span>
                            <span className={`${styles.chevron} ${isSubOpen ? styles.chevronOpen : ''}`}>
                              <ChevronDown size={14} />
                            </span>
                          </button>
                        ) : (
                          <Link
                            href={item.href!}
                            className={`${styles.navItem} ${isActive ? styles.active : ''}`}
                            onClick={onClose}
                          >
                            <span className={styles.icon}>{item.icon}</span>
                            <span>{item.name}</span>
                          </Link>
                        )}

                        {hasSubItems && isSubOpen && (
                          <div className={styles.subMenu}>
                            {item.subItems!.map((sub) => {
                              if (sub.superAdminOnly && user?.role !== 'SUPER_ADMIN') return null;
                              const isSubActive = pathname === sub.href;
                              return (
                                <Link
                                  key={sub.name}
                                  href={sub.href}
                                  className={`${styles.subNavItem} ${isSubActive ? styles.subActive : ''}`}
                                  onClick={onClose}
                                >
                                  {sub.name}
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </nav>
              </div>
            );
          })}
        </div>

        <div className={styles.logoutArea}>
          <button type="button" onClick={logout} className={styles.logoutBtn}>
            <LogOut size={15} />
            <span>Log Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
