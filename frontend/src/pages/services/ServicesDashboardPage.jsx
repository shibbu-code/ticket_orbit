import { Link } from 'react-router-dom';
import {
  Accessibility,
  AlertOctagon,
  ArrowRight,
  Calculator,
  Compass,
  FileWarning,
  History,
  LifeBuoy,
  PackageSearch,
  UtensilsCrossed,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';

export function ServicesDashboardPage() {
  const { totalCount } = useCart();

  const cards = [
    {
      to: '/services/companion',
      title: 'Smart Travel Companion',
      desc: 'Unified assistant combining bookings, live platform/coach info, budget, orders, and checklist.',
      icon: Compass,
      color: 'bg-navy-900 text-white',
    },
    {
      to: '/services/expenses/calculator',
      title: 'Travel Expense Calculator',
      desc: 'Estimate ticket, food, hotel, and transit budgets with group split & downloadable reports.',
      icon: Calculator,
      color: 'bg-royal-50 text-royal-600',
    },
    {
      to: '/services/food',
      title: `Smart Food Ordering ${totalCount > 0 ? `(${totalCount} in cart)` : ''}`,
      desc: 'Browse demo pantry menus, manage cart, and schedule simulated station deliveries.',
      icon: UtensilsCrossed,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      to: '/services/complaints',
      title: 'Complaint Management',
      desc: 'Submit travel complaints with optional images and track administrative resolution.',
      icon: FileWarning,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      to: '/services/lost-found',
      title: 'Smart Lost & Found',
      desc: 'Report lost or found items, inspect automated matches, and submit verification claims.',
      icon: PackageSearch,
      color: 'bg-royal-50 text-royal-700',
    },
    {
      to: '/services/accessibility',
      title: 'Accessibility Assistance',
      desc: 'Request wheelchairs, station navigation, boarding, elderly, or disability support.',
      icon: Accessibility,
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      to: '/services/emergency',
      title: 'Emergency Assistance',
      desc: 'Verified emergency helpline guidance and simulated assistance request dispatch.',
      icon: AlertOctagon,
      color: 'bg-rose-50 text-rose-600',
    },
    {
      to: '/services/history',
      title: 'Assistance Request History',
      desc: 'Unified status timeline for complaints, accessibility, emergency, and lost & found claims.',
      icon: History,
      color: 'bg-slate-100 text-navy-900',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-royal-600/30 border border-royal-400/40 px-3 py-1 text-xs font-bold text-royal-200 mb-2">
            <LifeBuoy className="h-3.5 w-3.5" />
            Part 4: Passenger Assistance &amp; Travel Services
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">
            Complete Rail Travel Assistance Hub
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Plan travel budgets, order simulated pantry meals, report lost items, and request accessible station support.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/services/companion" className="btn-primary text-xs">
            Open Travel Companion
          </Link>
          <Link to="/services/emergency" className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700">
            Emergency Help
          </Link>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.to}
              to={c.to}
              className="card-surface p-5 hover:shadow-elevated hover:border-royal-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className={`inline-flex rounded-xl p-2.5 mb-3 ${c.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-bold text-navy-900">{c.title}</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{c.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 mt-4">
                Open Service <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
