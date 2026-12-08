import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  Clock,
  DollarSign,
  FileSpreadsheet,
  FileWarning,
  LayoutDashboard,
  Menu,
  PackageSearch,
  Radio,
  Settings,
  Shield,
  ShieldAlert,
  Store,
  Ticket,
  TrainFront,
  Users,
  UtensilsCrossed,
  Accessibility,
  AlertOctagon,
  MapPin,
  Armchair,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const SIDEBAR_GROUPS = [
  {
    section: 'Dashboard',
    items: [{ to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    section: 'Operations',
    items: [
      { to: '/admin/operations', label: 'Real-Time Operations', icon: Radio },
      { to: '/admin/trains', label: 'Train Management', icon: TrainFront },
      { to: '/admin/routes-stations', label: 'Route & Stations', icon: MapPin },
      { to: '/admin/coaches-seats', label: 'Coach & Seat Layout', icon: Armchair },
    ],
  },
  {
    section: 'Bookings',
    items: [
      { to: '/admin/bookings', label: 'Booking Management', icon: Ticket },
      { to: '/admin/waiting-list', label: 'Waiting List Monitor', icon: Clock },
    ],
  },
  {
    section: 'Passengers',
    items: [{ to: '/admin/passengers', label: 'Passenger Management', icon: Users }],
  },
  {
    section: 'AI Analytics',
    items: [{ to: '/admin/ai-analytics', label: 'AI & ML Performance', icon: BrainCircuit }],
  },
  {
    section: 'Support',
    items: [
      { to: '/admin/support/complaints', label: 'Complaints', icon: FileWarning },
      { to: '/admin/support/lost-found', label: 'Lost & Found', icon: PackageSearch },
      { to: '/admin/support/accessibility', label: 'Accessibility', icon: Accessibility },
      { to: '/admin/support/emergency', label: 'Emergency Alerts', icon: AlertOctagon },
    ],
  },
  {
    section: 'Vendors',
    items: [
      { to: '/admin/vendors', label: 'Food Vendors', icon: Store },
      { to: '/admin/food-orders', label: 'Food Orders', icon: UtensilsCrossed },
    ],
  },
  {
    section: 'Finance',
    items: [
      { to: '/admin/revenue', label: 'Revenue Analytics', icon: BarChart3 },
      { to: '/admin/transactions', label: 'Transactions', icon: DollarSign },
    ],
  },
  {
    section: 'Reports',
    items: [{ to: '/admin/reports', label: 'Reports & Exports', icon: FileSpreadsheet }],
  },
  {
    section: 'System Settings',
    items: [
      { to: '/admin/staff', label: 'Admin & Staff', icon: Users },
      { to: '/admin/roles', label: 'Roles & Permissions', icon: Shield },
      { to: '/admin/system', label: 'System Monitoring', icon: Activity },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
      { to: '/admin/settings', label: 'Admin Profile', icon: Settings },
    ],
  },
];

export function AdminLayout({ children }) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (user?.role !== 'ADMIN') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="card-surface p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-extrabold text-navy-900">Administrator Portal Restricted</h1>
          <p className="text-sm text-slate-600">
            Sign in with Admin credentials (<strong>admin@ticketorbit.dev</strong> / <strong>Admin@2026</strong>) to access the Ticket Orbit Control Center.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6">
      <div className="lg:hidden mb-4 flex items-center justify-between rounded-xl bg-navy-900 px-4 py-3 text-white">
        <span className="text-sm font-bold">Admin Navigation</span>
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          className="rounded-lg bg-navy-800 p-1.5"
        >
          {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <aside
          className={`${
            sidebarOpen ? 'block' : 'hidden'
          } lg:block w-full lg:w-64 shrink-0`}
        >
          <div className="card-surface p-4 space-y-5 sticky top-20 max-h-[85vh] overflow-y-auto">
            <div className="border-b border-slate-100 pb-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-royal-600">
                Admin Control Center
              </p>
              <p className="text-xs font-bold text-navy-900 truncate mt-0.5">{user.fullName}</p>
              <p className="text-[11px] text-slate-500 font-mono">
                {user.adminRole && user.adminRole !== 'NONE' ? user.adminRole : 'SUPER_ADMIN'}
              </p>
            </div>

            {SIDEBAR_GROUPS.map((grp) => (
              <div key={grp.section} className="space-y-1">
                <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {grp.section}
                </p>
                {grp.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                          isActive
                            ? 'bg-royal-600 text-white shadow-sm'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        <div className="flex-1 min-w-0 space-y-6">{children}</div>
      </div>
    </div>
  );
}
