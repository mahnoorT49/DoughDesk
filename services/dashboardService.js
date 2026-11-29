// services/dashboardService.js - works out the Dashboard numbers from plain data.

// What the API sends for one stock log entry
const logToJson = (l) => ({
  _id: l._id,
  type: l.type,
  itemName: l.itemName,
  quantity: l.quantity,
  unit: l.unit,
  note: l.note,
  createdAt: l.createdAt,
});

/**
 * @param {Array}  materials     the user's materials (plain objects)
 * @param {number} productCount  how many products the user has
 * @param {Array}  logs          the user's latest stock logs (newest first)
 */
export function buildDashboard(materials, productCount, logs) {
  // Low stock: an alert level is set, some stock is left, and it is at or below the level
  const lowStock = materials
    .filter((m) => m.lowStockLevel > 0 && m.stockQuantity > 0 && m.stockQuantity <= m.lowStockLevel)
    .map((m) => ({ _id: m._id, name: m.name, unit: m.unit, stockQuantity: m.stockQuantity, lowStockLevel: m.lowStockLevel }));

  // Out of stock: nothing left. It never overlaps with lowStock.
  const outOfStock = materials
    .filter((m) => m.stockQuantity === 0)
    .map((m) => ({ _id: m._id, name: m.name, unit: m.unit }));

  return {
    materialCount: materials.length,
    productCount,
    lowStock,
    outOfStock,
    recentLogs: logs.map(logToJson),
  };
}
