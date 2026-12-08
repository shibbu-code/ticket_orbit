import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Info, Plus } from 'lucide-react';
import { adminApi, servicesApi } from '../../api/endpoints';
import { AdminLayout } from '../../components/AdminLayout';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminVendorsPage() {
  const [vendors, setVendors] = useState([]);
  const [form, setForm] = useState({ vendorCode: '', name: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const list = await adminApi.listVendors();
      setVendors(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createVendor(form);
      setForm({ vendorCode: '', name: '', description: '' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleStatus = async (v) => {
    try {
      await adminApi.toggleVendorStatus(v._id, !v.isActive);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Food Vendor Management (Demo)</h1>
      <ErrorBanner message={error} />

      <div className="card-surface p-5 space-y-3">
        <h2 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-royal-600" /> Add Demo Catering Vendor
        </h2>
        <form onSubmit={handleCreate} className="grid sm:grid-cols-4 gap-2.5">
          <input required placeholder="Code (e.g. VND-METRO)" value={form.vendorCode} onChange={(e) => setForm({ ...form, vendorCode: e.target.value })} className="input-field text-xs" />
          <input required placeholder="Vendor Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field text-xs" />
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field text-xs" />
          <button type="submit" className="btn-primary py-2 text-xs">Add Vendor</button>
        </form>
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vendors.map((v) => (
            <div key={v._id} className="card-surface p-5 space-y-3 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold bg-navy-900 text-white px-2 py-0.5 rounded">{v.vendorCode}</span>
                <StatusBadge status={v.isActive ? 'CONFIRMED' : 'CANCELLED'} />
              </div>
              <h3 className="text-sm font-bold text-navy-900">{v.name}</h3>
              <p className="text-slate-600">{v.description}</p>
              <p className="font-mono text-slate-700">
                Menu Items: {v.menuItemsCount} • Simulated Sales: ₹{v.simulatedSalesTotal}
              </p>
              <button type="button" onClick={() => toggleStatus(v)} className="btn-secondary w-full py-1.5 text-xs">
                {v.isActive ? 'Deactivate Vendor' : 'Activate Vendor'}
              </button>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminFoodOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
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

  const updateOrder = async (id, status) => {
    try {
      await servicesApi.updateFoodOrderStatus(id, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Food Order Management (Simulated)</h1>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="p-3">Order #</th>
                <th className="p-3">Station</th>
                <th className="p-3">Items</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((o) => (
                <tr key={o._id}>
                  <td className="p-3 font-mono font-bold text-navy-900">{o.orderNumber}</td>
                  <td className="p-3">{o.deliveryStationCode}</td>
                  <td className="p-3">{o.items.map((i) => `${i.name}×${i.quantity}`).join(', ')}</td>
                  <td className="p-3 font-mono font-bold">₹{o.totalAmount}</td>
                  <td className="p-3">
                    <select value={o.status} onChange={(e) => updateOrder(o._id, e.target.value)} className="input-field w-auto py-1 text-xs">
                      {['Order Placed', 'Confirmed', 'Preparing', 'Ready', 'Delivered', 'Cancelled'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminRevenuePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getRevenueOverview()
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Revenue &amp; Business Analytics (Simulated)</h1>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : data ? (
        <>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-center gap-2">
            <Info className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{data.disclaimer}</span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              ['Simulated Ticket Gross', `₹${data.summary.simulatedBookingGross}`],
              ['Simulated Food Gross', `₹${data.summary.simulatedFoodSalesTotal}`],
              ['Simulated Refunds', `₹${data.summary.simulatedRefundsTotal}`],
              ['Gross Txn Value', `₹${data.summary.grossTransactionValue}`],
              ['Est. Platform Margin (5%)', `₹${data.summary.estimatedPlatformRevenue}`],
            ].map(([lbl, val]) => (
              <div key={lbl} className="card-surface p-4 text-xs">
                <p className="text-slate-500 font-semibold">{lbl}</p>
                <p className="text-xl font-extrabold font-mono text-navy-900 mt-1">{val}</p>
              </div>
            ))}
          </div>

          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-bold text-navy-900">Daily Simulated Gross Trends</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dailyTrends || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="bookingsGross" name="Ticket Txns (₹)" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="foodGross" name="Food Txns (₹)" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      ) : null}
    </AdminLayout>
  );
}

export function AdminTransactionsPage() {
  const [txns, setTxns] = useState([]);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listTransactions({ category });
      setTxns(res.transactions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [category]);

  return (
    <AdminLayout>
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-extrabold text-navy-900">Simulated Transaction Ledger</h1>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field w-auto text-xs">
          <option value="">All Categories</option>
          <option value="TICKET_BOOKING">Ticket Bookings</option>
          <option value="FOOD_ORDER">Food Orders</option>
        </select>
      </div>
      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="p-3">Ref</th>
                <th className="p-3">Category</th>
                <th className="p-3">User</th>
                <th className="p-3">Method</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Amount (Sim)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {txns.map((t) => (
                <tr key={`${t.category}_${t.id}`}>
                  <td className="p-3 font-mono font-bold text-navy-900">{t.ref}</td>
                  <td className="p-3">{t.category}</td>
                  <td className="p-3">{t.userEmail}</td>
                  <td className="p-3">{t.method}</td>
                  <td className="p-3"><StatusBadge status={t.status === 'SUCCESS' ? 'CONFIRMED' : 'WAITING'} /></td>
                  <td className="p-3 text-right font-mono font-bold">₹{t.amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
