import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  TrainFront,
  LayoutDashboard,
  Search,
  Ticket,
  Clock,
  Users,
  ArrowUpCircle,
  UserCircle,
  Bell,
  LogOut,
  Menu,
  X,
  CheckCheck,
  BrainCircuit,
  ShieldAlert,
  Navigation,
  QrCode,
  LifeBuoy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export function AppLayout({ children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const { notifications, unreadCount, markRead, markAllRead } = useSocket();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = isAuthenticated
    ? [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/search', label: 'Search Trains', icon: Search },
        { to: '/bookings', label: 'My Bookings', icon: Ticket },
        { to: '/waiting-list', label: 'Waiting List', icon: Clock },
        { to: '/group-booking', label: 'Group Booking', icon: Users },
        { to: '/seat-upgrade', label: 'Upgrades', icon: ArrowUpCircle },
        { to: '/ai-insights', label: 'AI Insights', icon: BrainCircuit },
        { to: '/journey', label: 'Journey Hub', icon: Navigation },
        { to: '/services', label: 'Services', icon: LifeBuoy },
        ...(user?.role === 'STAFF' || user?.role === 'ADMIN'
          ? [{ to: '/staff/boarding-verify', label: 'Boarding Scan', icon: QrCode }]
          : []),
        ...(user?.role === 'ADMIN'
          ? [{ to: '/admin', label: 'Admin Portal', icon: ShieldAlert }]
          : []),
      ]
    : [
        { to: '/', label: 'Home', icon: TrainFront },
        { to: '/search', label: 'Search Trains', icon: Search },
      ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-navy-800 bg-navy-900 text-white shadow-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link to={isAuthenticated ? '/dashboard' : '/'} className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-royal-600 shadow-inner">
                <TrainFront className="h-5 w-5 text-white" />
              </div>
              <div>
                <span className="font-display text-lg font-extrabold tracking-tight text-white">
                  TICKET ORBIT
                </span>
                <span className="hidden sm:block text-[10px] uppercase tracking-widest text-royal-300 font-semibold -mt-1">
                  Dynamic Rail Intelligence
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-royal-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-2.5">
              {isAuthenticated ? (
                <>
                  {/* Notifications */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setNotifOpen((v) => !v)}
                      className="relative rounded-xl bg-navy-800 p-2 text-slate-200 hover:bg-navy-700 hover:text-white transition"
                      aria-label="Notifications"
                    >
                      <Bell className="h-5 w-5" />
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-navy-950">
                          {unreadCount}
                        </span>
                      )}
                    </button>

                    {notifOpen && (
                      <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-elevated overflow-hidden z-50">
                        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50">
                          <span className="text-xs font-bold uppercase tracking-wider text-navy-900">
                            Notifications ({unreadCount} unread)
                          </span>
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={markAllRead}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-royal-600 hover:text-royal-700"
                            >
                              <CheckCheck className="h-3.5 w-3.5" />
                              Mark all read
                            </button>
                          )}
                        </div>
                        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                          {notifications.length === 0 ? (
                            <p className="p-6 text-center text-xs text-slate-500">
                              No notifications yet.
                            </p>
                          ) : (
                            notifications.slice(0, 12).map((n) => (
                              <button
                                key={n._id}
                                type="button"
                                onClick={() => {
                                  if (!n.isRead) markRead(n._id);
                                  setNotifOpen(false);
                                  if (n.actionUrl) navigate(n.actionUrl);
                                }}
                                className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition ${
                                  !n.isRead ? 'bg-royal-50/50' : ''
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-bold text-navy-900">{n.title}</p>
                                  {!n.isRead && (
                                    <span className="h-2 w-2 rounded-full bg-royal-600 mt-1 shrink-0" />
                                  )}
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                                  {n.message}
                                </p>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <Link
                    to="/profile"
                    className="hidden sm:flex items-center gap-2 rounded-xl bg-navy-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-navy-700"
                  >
                    <UserCircle className="h-4 w-4 text-royal-400" />
                    <span className="max-w-[110px] truncate">{user?.fullName}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-navy-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-navy-800 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </>
              ) : (
                <div className="hidden sm:flex items-center gap-2">
                  <Link
                    to="/login"
                    className="rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-navy-800"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-xl bg-royal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-royal-500 shadow-sm"
                  >
                    Create Account
                  </Link>
                </div>
              )}

              {/* Mobile Hamburger */}
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="lg:hidden rounded-xl bg-navy-800 p-2 text-slate-200"
                aria-label="Toggle Menu"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-navy-800 bg-navy-900 px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                      isActive ? 'bg-royal-600 text-white' : 'text-slate-300 hover:bg-navy-800'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
            {isAuthenticated ? (
              <>
                <NavLink
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 hover:bg-navy-800"
                >
                  <UserCircle className="h-4 w-4" />
                  Profile ({user?.fullName})
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    handleLogout();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-300 hover:bg-navy-800"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl border border-navy-700 py-2 text-sm font-semibold text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center rounded-xl bg-royal-600 py-2 text-sm font-semibold text-white"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 mt-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <TrainFront className="h-4 w-4 text-royal-600" />
            <span className="font-bold text-navy-900">TICKET ORBIT</span>
            <span>— Beyond Ticket Booking, Towards Intelligent Railway Travel.</span>
          </div>
          <span>Part 1: Smart Booking &amp; Dynamic Seat Management • Demo Railway Data</span>
        </div>
      </footer>
    </div>
  );
}
