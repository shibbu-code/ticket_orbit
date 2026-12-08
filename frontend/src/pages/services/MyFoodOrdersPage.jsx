import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, UtensilsCrossed } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

const ORDER_STATUSES = ['Order Placed', 'Confirmed', 'Preparing', 'Ready', 'Delivered', 'Cancelled'];

export function MyFoodOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isStaff = ['STAFF', 'ADMIN'].includes(user?.role);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await servicesApi.listFoodOrders();
      setOrders(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleStatusChange = async (id, status) => {
    try {
      await servicesApi.updateFoodOrderStatus(id, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading food orders..." />;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">
            {isStaff ? 'Vendor Food Order Console & My Orders' : 'My Food Orders'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">Track simulated meal preparation and station delivery status.</p>
        </div>
        <div className="flex gap-2.5 self-start">
          <Link to="/services/food" className="btn-primary text-xs">
            <UtensilsCrossed className="h-4 w-4" />
            Order Food
          </Link>
          <button type="button" onClick={load} className="btn-secondary text-xs">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {orders.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No food orders placed yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord) => (
            <div key={ord._id} className="card-surface p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2.5 py-0.5 rounded">
                    {ord.orderNumber}
                  </span>
                  <StatusBadge
                    status={
                      ord.status === 'Delivered'
                        ? 'CONFIRMED'
                        : ord.status === 'Cancelled'
                        ? 'CANCELLED'
                        : 'WAITING'
                    }
                  />
                  <span className="text-xs font-semibold text-slate-600">
                    Delivery at {ord.deliveryStationCode} ({ord.deliveryStationName})
                    {ord.coachSeatInfo ? ` • Seat ${ord.coachSeatInfo}` : ''}
                  </span>
                </div>
                <span className="font-mono text-base font-extrabold text-navy-900">₹{ord.totalAmount}</span>
              </div>

              <div className="text-xs text-slate-700 flex flex-wrap gap-2">
                {ord.items.map((it, idx) => (
                  <span key={idx} className="rounded-lg bg-slate-100 px-2.5 py-1">
                    {it.name} × {it.quantity} (₹{it.subtotal})
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-500">
                  Status: <strong>{ord.status}</strong> • Placed {new Date(ord.createdAt).toLocaleString()}
                </span>

                {isStaff ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-500">Vendor Update:</span>
                    <select
                      value={ord.status}
                      onChange={(e) => handleStatusChange(ord._id, e.target.value)}
                      className="input-field w-auto py-1 text-xs"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  ord.status === 'Order Placed' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(ord._id, 'Cancelled')}
                      className="text-rose-600 font-semibold hover:underline"
                    >
                      Cancel Order
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
