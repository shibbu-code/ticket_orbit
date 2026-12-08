import { FoodVendor } from '../../models/FoodVendor.js';
import { FoodItem } from '../../models/FoodItem.js';
import { FoodOrder } from '../../models/FoodOrder.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from './auditSystem.service.js';

export async function listVendorsWithAnalytics() {
  const [vendors, items, orders] = await Promise.all([
    FoodVendor.find({}).sort({ name: 1 }).lean(),
    FoodItem.find({}).lean(),
    FoodOrder.find({ status: { $ne: 'Cancelled' } }).lean(),
  ]);

  const itemVendorMap = new Map(items.map((i) => [String(i._id), i.vendorName]));

  const statsByVendor = new Map();
  for (const ord of orders) {
    for (const line of ord.items) {
      const vName = itemVendorMap.get(String(line.foodItem)) || 'Orbit Express Kitchen (Demo)';
      const cur = statsByVendor.get(vName) || { orderCount: 0, salesTotal: 0 };
      cur.orderCount += 1;
      cur.salesTotal += line.subtotal || 0;
      statsByVendor.set(vName, cur);
    }
  }

  return vendors.map((v) => {
    const vendorItems = items.filter((i) => i.vendorName === v.name);
    const stats = statsByVendor.get(v.name) || { orderCount: 0, salesTotal: 0 };
    return {
      ...v,
      menuItemsCount: vendorItems.length,
      simulatedOrderLines: stats.orderCount,
      simulatedSalesTotal: stats.salesTotal,
    };
  });
}

export async function createVendor({ actor, vendorCode, name, description = '', stationCodes = [], contactPerson = '' }) {
  if (!vendorCode || !name) {
    throw new AppError('vendorCode and name are required.', 400, 'INVALID_VENDOR');
  }
  const vendor = await FoodVendor.create({
    vendorCode: vendorCode.toUpperCase().trim(),
    name: name.trim(),
    description,
    stationCodes: stationCodes.length ? stationCodes.map((s) => s.toUpperCase()) : ['BPL', 'ET', 'NGP'],
    contactPerson: contactPerson || 'Operations Manager',
    isActive: true,
    isSimulated: true,
  });

  await recordAuditLog({
    actor,
    action: 'CREATE_VENDOR',
    module: 'VENDORS',
    recordId: vendor._id,
    details: { vendorCode: vendor.vendorCode, name: vendor.name },
  });

  return vendor.toObject();
}

export async function updateVendor({ actor, id, updates }) {
  const vendor = await FoodVendor.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();
  if (!vendor) throw new AppError('Food vendor not found.', 404, 'VENDOR_NOT_FOUND');

  await recordAuditLog({
    actor,
    action: 'UPDATE_VENDOR',
    module: 'VENDORS',
    recordId: vendor._id,
    details: { vendorCode: vendor.vendorCode },
  });

  return vendor;
}

export async function toggleVendorStatus({ actor, id, isActive }) {
  const vendor = await FoodVendor.findByIdAndUpdate(
    id,
    { $set: { isActive: Boolean(isActive) } },
    { new: true }
  ).lean();
  if (!vendor) throw new AppError('Food vendor not found.', 404, 'VENDOR_NOT_FOUND');

  await recordAuditLog({
    actor,
    action: isActive ? 'ACTIVATE_VENDOR' : 'DEACTIVATE_VENDOR',
    module: 'VENDORS',
    recordId: vendor._id,
    details: { vendorCode: vendor.vendorCode, isActive: vendor.isActive },
  });

  return vendor;
}
