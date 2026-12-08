import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { bookingsApi, servicesApi, trainsApi } from '../../api/endpoints';
import { useCart } from '../../context/CartContext';
import { ErrorBanner } from '../../components/ErrorBanner';

export function ShoppingCartPage() {
  const { items, totalAmount, updateQuantity, removeItem, clearCart } = useCart();
  const navigate = useNavigate();

  const [stations, setStations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [deliveryStationCode, setDeliveryStationCode] = useState('BPL');
  const [bookingId, setBookingId] = useState('');
  const [coachSeatInfo, setCoachSeatInfo] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    trainsApi.listStations().then(setStations).catch(() => {});
    bookingsApi
      .listMyBookings('CONFIRMED')
      .then((list) => {
        setBookings(list);
        if (list[0]) {
          setBookingId(list[0]._id);
          setDeliveryStationCode(list[0].fromStationCode);
          setCoachSeatInfo(list[0].passengers.map((p) => p.assignedSeatLabel).join(', '));
        }
      })
      .catch(() => {});
  }, []);

  const handleCheckout = async (e) => {
    e.preventDefault();
    setPlacing(true);
    setError('');
    try {
      await servicesApi.createFoodOrder({
        bookingId: bookingId || null,
        deliveryStationCode,
        coachSeatInfo,
        items: items.map((i) => ({ foodItemId: i._id, quantity: i.quantity })),
      });
      clearCart();
      navigate('/services/food/orders');
    } catch (err) {
      setError(err.message);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/services/food" className="inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Food Menu
      </Link>

      <h1 className="text-3xl font-extrabold text-navy-900">Your Food Cart</h1>
      <ErrorBanner message={error} />

      {items.length === 0 ? (
        <div className="card-surface p-12 text-center space-y-3">
          <ShoppingBag className="h-10 w-10 text-slate-400 mx-auto" />
          <p className="text-base font-bold text-navy-900">Your cart is empty</p>
          <Link to="/services/food" className="btn-primary inline-flex">
            Browse Food Menu
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            {items.map((item) => (
              <div key={item._id} className="card-surface p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-navy-900">{item.name}</p>
                  <p className="text-xs text-slate-500">₹{item.price} each</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item._id, item.quantity - 1)}
                      className="p-1.5 text-slate-700 hover:text-royal-600"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item._id, item.quantity + 1)}
                      className="p-1.5 text-slate-700 hover:text-royal-600"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="font-mono text-sm font-bold text-navy-900 w-16 text-right">
                    ₹{item.price * item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(item._id)}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCheckout} className="lg:col-span-5 card-surface p-6 space-y-4 h-fit">
            <h2 className="text-lg font-bold text-navy-900">Delivery Details (Simulated)</h2>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Link Confirmed Booking (Optional)
              </label>
              <select
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                className="input-field"
              >
                <option value="">Standalone Station Pickup</option>
                {bookings.map((b) => (
                  <option key={b._id} value={b._id}>
                    PNR {b.pnr} ({b.fromStationCode} → {b.toStationCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Delivery Station
              </label>
              <select
                value={deliveryStationCode}
                onChange={(e) => setDeliveryStationCode(e.target.value)}
                className="input-field"
              >
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Coach / Seat Info
              </label>
              <input
                type="text"
                value={coachSeatInfo}
                onChange={(e) => setCoachSeatInfo(e.target.value)}
                placeholder="e.g. B1-14"
                className="input-field"
              />
            </div>

            <div className="border-t border-slate-100 pt-3 flex justify-between text-base font-extrabold text-navy-900">
              <span>Simulated Order Total</span>
              <span className="font-mono">₹{totalAmount}</span>
            </div>

            <button type="submit" disabled={placing} className="btn-primary w-full py-3">
              {placing ? 'Placing Simulated Order...' : 'Place Simulated Food Order'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
