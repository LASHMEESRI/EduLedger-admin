import {
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';
import { useStaffAuth } from '../context/StaffAuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const staffNavGroups: NavGroup[] = [
  {
    heading: 'Overview',
    items: [{ to: '/staff', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    heading: 'Teaching Workspace',
    items: [
      { to: '/staff/courses', label: 'My Courses', icon: BookOpen },
      { to: '/staff/students', label: 'All Students', icon: Users },
      { to: '/staff/doubts', label: 'Doubt Management', icon: MessageSquare },
    ],
  },
  {
    heading: 'Account',
    items: [
      { to: '/staff/notifications', label: 'Notifications', icon: Bell },
      { to: '/staff/profile', label: 'My Profile', icon: UserCircle2 },
    ],
  },
];

const allStaffNavItems = staffNavGroups.flatMap((g) => g.items);

export function StaffLayout() {
  const { staffUser, logoutStaff } = useStaffAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentNav =
    allStaffNavItems.find((item) =>
      item.to === '/staff'
        ? location.pathname === '/staff'
        : location.pathname.startsWith(item.to)
    ) ?? allStaffNavItems[0];

  const renderNavLinks = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
      {staffNavGroups.map((group) => (
        <div key={group.heading} className="space-y-1">
          {!isCollapsed && (
            <div className="px-3 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {group.heading}
            </div>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/staff'}
                  onClick={onNavigate}
                  title={isCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-50/90 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 ring-1 ring-teal-200/80 dark:ring-teal-800/60 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50/80 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        <div className="h-14 flex items-center justify-between px-3.5 border-b border-slate-200/90 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs ring-1 ring-teal-500/30">
              <GraduationCap className="h-4 w-4" />
            </div>
            {!collapsed && (
              <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                LearnSphere Staff
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderNavLinks(collapsed)}

        <div className="border-t border-slate-200/90 dark:border-slate-800 p-2.5">
          <button
            type="button"
            onClick={logoutStaff}
            title={collapsed ? 'Sign out' : undefined}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/50 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-64 h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="h-14 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs">
                  <GraduationCap className="h-4 w-4" />
                </div>
                <span className="font-display text-sm font-bold tracking-tight">
                  LearnSphere Staff
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false, () => setMobileOpen(false))}
            <div className="border-t border-slate-200 dark:border-slate-800 p-3">
              <button
                type="button"
                onClick={logoutStaff}
                className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 flex items-center justify-between gap-4 px-4 sm:px-6 border-b border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-xs font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap">
                Staff Portal
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <ThemeSwitcher />
            <div className="hidden md:flex items-center gap-2.5 pl-3 border-l border-slate-200 dark:border-slate-800">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/60 text-xs font-semibold text-teal-700 dark:text-teal-300">
                {staffUser?.fullName?.charAt(0).toUpperCase() || 'S'}
              </div>
              <div className="text-left leading-tight">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 max-w-[140px] truncate">
                  {staffUser?.fullName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  {staffUser?.staffId}
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-slate-200/80 dark:border-slate-800/80 px-4 sm:px-6 py-3 text-[11px] text-slate-400 dark:text-slate-500 flex flex-wrap items-center justify-between gap-2 max-w-[1440px] w-full mx-auto">
          <span>LearnSphere Staff Portal</span>
          <span>Assigned Courses &amp; Student Mentorship Workspace</span>
        </footer>
      </div>
    </div>
  );
}
