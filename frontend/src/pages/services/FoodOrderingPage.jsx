import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Plus, ShoppingCart, UtensilsCrossed } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

export function FoodOrderingPage() {
  const { user } = useAuth();
  const { items: cartItems, totalCount, addItem } = useCart();
  const [menu, setMenu] = useState([]);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Demo Vendor Add Item
  const [newItem, setNewItem] = useState({ name: '', category: 'MEALS', price: 180, description: '' });

  const loadMenu = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await servicesApi.listFoodMenu({
        ...(category ? { category } : {}),
        ...( ['STAFF', 'ADMIN'].includes(user?.role) ? { all: 'true' } : {} ),
      });
      setMenu(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMenu();
  }, [category]);

  const handleAddVendorItem = async (e) => {
    e.preventDefault();
    try {
      await servicesApi.createFoodItem(newItem);
      setNewItem({ name: '', category: 'MEALS', price: 180, description: '' });
      await loadMenu();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Smart Journey Food Ordering</h1>
          <p className="text-sm text-slate-600 mt-1">
            Order fresh meals from demo pantry vendors for delivery at upcoming journey stations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 self-start">
          <Link to="/services/food/orders" className="btn-secondary text-xs">
            My Food Orders
          </Link>
          <Link to="/services/food/cart" className="btn-primary text-xs">
            <ShoppingCart className="h-4 w-4" />
            Cart ({totalCount})
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-royal-200 bg-royal-50/70 px-4 py-3 text-xs text-navy-900 flex items-center gap-2">
        <Info className="h-4 w-4 text-royal-600 shrink-0" />
        <span>
          Simulated Pantry Demo: Menus, vendors, and orders are simulated for demonstration and not linked to official railway catering.
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {['', 'MEALS', 'COMBOS', 'SNACKS', 'BEVERAGES', 'DESSERTS'].map((cat) => (
          <button
            key={cat || 'ALL'}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
              category === cat
                ? 'border-royal-600 bg-royal-600 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {cat || 'ALL ITEMS'}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} />

      {['STAFF', 'ADMIN'].includes(user?.role) && (
        <div className="card-surface p-5 border-royal-200 bg-royal-50/40 space-y-3">
          <h2 className="text-sm font-bold text-navy-900">Demo Vendor Menu Manager (Staff / Admin)</h2>
          <form onSubmit={handleAddVendorItem} className="grid sm:grid-cols-5 gap-3 items-end">
            <input
              type="text"
              required
              placeholder="Dish name"
              value={newItem.name}
              onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
              className="input-field"
            />
            <select
              value={newItem.category}
              onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
              className="input-field"
            >
              <option value="MEALS">MEALS</option>
              <option value="COMBOS">COMBOS</option>
              <option value="SNACKS">SNACKS</option>
              <option value="BEVERAGES">BEVERAGES</option>
              <option value="DESSERTS">DESSERTS</option>
            </select>
            <input
              type="number"
              min={10}
              required
              value={newItem.price}
              onChange={(e) => setNewItem({ ...newItem, price: Number(e.target.value) })}
              className="input-field"
            />
            <input
              type="text"
              placeholder="Short description"
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
              className="input-field"
            />
            <button type="submit" className="btn-primary py-2.5 text-xs">
              <Plus className="h-4 w-4" />
              Add Menu Item
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading demo pantry menu..." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {menu.map((item) => {
            const inCartQty = cartItems.find((c) => c._id === item._id)?.quantity || 0;
            return (
              <div key={item._id} className="card-surface p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="h-24 rounded-xl bg-gradient-to-br from-navy-900 to-royal-700 text-white flex items-center justify-center mb-3">
                    <UtensilsCrossed className="h-9 w-9 opacity-85" />
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-navy-900">{item.name}</h3>
                    <span className="font-mono text-sm font-extrabold text-royal-700">₹{item.price}</span>
                  </div>
                  <p className="text-[11px] text-royal-600 font-semibold mt-0.5">
                    {item.category} • {item.vendorName}
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5">{item.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => addItem(item)}
                  className="btn-primary w-full py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {inCartQty > 0 ? `Add Another (${inCartQty} in cart)` : 'Add to Cart'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
