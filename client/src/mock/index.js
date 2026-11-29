import * as data from './data';

// In-memory copies so add/edit/delete work while testing
let materials = data.materials.map((m) => ({ ...m }));
let products = data.products.map((p) => ({ ...p }));
let logs = data.logs.map((l) => ({ ...l }));   // in memory, so new activity shows up

// Used to convert between units of the same category (like the real server will)
const FACTOR = { g: 1, kg: 1000, ml: 1, litre: 1000, piece: 1, dozen: 12 };
const CATEGORY = { g: 'weight', kg: 'weight', ml: 'volume', litre: 'volume', piece: 'count', dozen: 'count' };

// Returns the first product whose recipe uses this material (or undefined)
function productUsing(materialId) {
  return products.find((p) => p.recipe.some((r) => r.material === materialId));
}

// Cost of each recipe line, using the material's average cost
function costLines(p) {
  return p.recipe.map((r) => {
    const m = materials.find((x) => x._id === r.material);
    const amount = (r.quantityUsed * FACTOR[r.unit]) / FACTOR[m.unit];   // in the material's own unit
    return { materialName: m.name, quantityUsed: r.quantityUsed, unit: r.unit, cost: amount * m.averageCost };
  });
}

// Pretends to be the server's costing: material + labour + other costs, per unit, and the selling price
function withCosts(p) {
  const materialCost = costLines(p).reduce((sum, l) => sum + l.cost, 0);
  const totalCost = materialCost + p.labourCost + p.otherCosts;
  const costPerUnit = p.productionQuantity ? totalCost / p.productionQuantity : null;
  const sellingPrice = costPerUnit === null ? null : costPerUnit * (1 + p.profitPercentage / 100);
  return { ...p, materialCost, totalCost, costPerUnit, sellingPrice };
}

// The products list only needs a few fields
function listRow(p) {
  const c = withCosts(p);
  return {
    _id: p._id, name: p.name, stockQuantity: p.stockQuantity,
    productionQuantity: p.productionQuantity, sellingPrice: c.sellingPrice, costPerUnit: c.costPerUnit,
  };
}

// The detail page needs material name and unit, not just the id
function detail(p) {
  const c = withCosts(p);
  return {
    ...p,
    costPerUnit: c.costPerUnit,
    sellingPrice: c.sellingPrice,
    recipe: p.recipe.map((r) => {
      const m = materials.find((x) => x._id === r.material);
      return { ...r, material: { _id: r.material, name: m ? m.name : 'Unknown', unit: m ? m.unit : '' } };
    }),
  };
}

// Sample store results for the price comparison page
const flourResults = [
  { store: 'Store A', title: 'Fine flour, 5 kg', price: 1050, link: 'https://example.com/store-a/fine-flour-5kg' },
  { store: 'Store C', title: 'Fine flour, 5 kg', price: 1120, link: 'https://example.com/store-c/fine-flour-5kg' },
  { store: 'Store A', title: 'Fine flour, 10 kg', price: 2150, link: 'https://example.com/store-a/fine-flour-10kg' },
];
const sugarResults = [
  { store: 'Store A', title: 'White sugar, 1 kg', price: 180, link: 'https://example.com/store-a/white-sugar-1kg' },
  { store: 'Store C', title: 'White sugar, 5 kg', price: 880, link: 'https://example.com/store-c/white-sugar-5kg' },
];

// Pretends to be the server. path example: '/materials/m1'
export function mockApi(path, method, body) {
  const parts = path.split('?')[0].split('/').filter(Boolean);
  const area = parts[0];
  const id = parts[1];

  if (area === 'auth') {
    if (id === 'me') return data.user;
    if (id === 'password') {
      // Error case for testing: type "wrong" as the current password
      if (body && body.currentPassword === 'wrong') throw new Error('Current password is incorrect');
      return { message: 'Password changed' };
    }    
    // Error case for testing: log in with password "wrong"
    if (id === 'login' && body && body.password === 'wrong') throw new Error('Wrong email or password');
    return { token: 'mock-token', user: data.user }; // login and register
  }

  if (area === 'materials') {
    if (method === 'GET') return id ? materials.find((m) => m._id === id) : [...materials];
    if (method === 'POST') {
      const m = { ...body, _id: 'm' + Date.now(), averageCost: body.price / body.purchaseQuantity };
      materials.push(m);
      return m;
    }
    if (method === 'PUT') {
      materials = materials.map((m) => (m._id === id ? { ...m, ...body } : m));
      return materials.find((m) => m._id === id);
    }
    if (method === 'DELETE') {
      const p = productUsing(id);
      if (p) throw new Error('Cannot delete: this material is used in the recipe of ' + p.name);
      materials = materials.filter((m) => m._id !== id);
      return { message: 'Material deleted' };
    }
  }

  if (area === 'products') {
    if (method === 'GET') return id ? detail(products.find((p) => p._id === id)) : products.map(listRow);
    if (method === 'POST') {
      const p = { ...body, _id: 'p' + Date.now() };
      products.push(p);
      return withCosts(p);
    }
    if (method === 'PUT') {
      products = products.map((p) => (p._id === id ? { ...p, ...body } : p));
      return products.find((p) => p._id === id);
    }
    if (method === 'DELETE') {
      products = products.filter((p) => p._id !== id);
      return { message: 'Product deleted' };
    }
  }

  if (area === 'dashboard') {
    return {
      materialCount: materials.length,
      productCount: products.length,
      lowStock: materials
        .filter((m) => m.stockQuantity > 0 && m.stockQuantity <= m.lowStockLevel)
        .map((m) => ({ name: m.name, unit: m.unit, stockQuantity: m.stockQuantity, lowStockLevel: m.lowStockLevel })),
      outOfStock: materials.filter((m) => m.stockQuantity === 0).map((m) => ({ name: m.name, unit: m.unit })),
      recentLogs: logs.slice(0, 20),
    };
  }

  if (area === 'inventory') {
    if (method === 'GET') {
      return { materials: [...materials], products: products.map(listRow), logs: logs.slice(0, 20) };
    }

    if (id === 'restock') {
      const m = materials.find((x) => x._id === body.material);
      if (!m) throw new Error('Material not found');
      if (CATEGORY[body.unit] !== CATEGORY[m.unit]) throw new Error('Wrong unit: ' + m.name + ' is measured in ' + m.unit);

      // Convert the quantity into the material's own unit, then work out the weighted average cost
      const added = (body.quantity * FACTOR[body.unit]) / FACTOR[m.unit];
      const newStock = m.stockQuantity + added;
      const newAverage = (m.stockQuantity * m.averageCost + body.cost) / newStock;

      const updated = { ...m, stockQuantity: Math.round(newStock * 1000) / 1000, averageCost: newAverage };
      materials = materials.map((x) => (x._id === m._id ? updated : x));

      const log = { type: 'restock', itemName: m.name, quantity: body.quantity, unit: body.unit, note: '', createdAt: new Date().toISOString() };
      logs = [log, ...logs];
      return { material: updated, log };
    }

    if (id === 'produce') {
      const p = products.find((x) => x._id === body.product);
      const qty = Number(body.quantity);
      if (!p) throw new Error('Product not found');
      if (!p.productionQuantity) throw new Error('Set units per batch for ' + p.name + ' first');

      // Each recipe line is the amount for one batch, so scale it to the quantity produced
      const needs = p.recipe.map((r) => {
        const m = materials.find((x) => x._id === r.material);
        if (CATEGORY[r.unit] !== CATEGORY[m.unit]) throw new Error('Wrong unit for ' + m.name);
        const amount = ((r.quantityUsed * qty) / p.productionQuantity) * (FACTOR[r.unit] / FACTOR[m.unit]);
        return { m, amount };
      });
      for (const n of needs) {
        if (n.m.stockQuantity < n.amount) throw new Error('Not enough ' + n.m.name + ' in stock');
      }

      // Take the materials out of stock and add the finished products
      materials = materials.map((m) => {
        const n = needs.find((x) => x.m._id === m._id);
        return n ? { ...m, stockQuantity: Math.round((m.stockQuantity - n.amount) * 1000) / 1000 } : m;
      });
      products = products.map((x) => (x._id === p._id ? { ...x, stockQuantity: x.stockQuantity + qty } : x));

      const log = { type: 'produce', itemName: p.name, quantity: qty, unit: 'piece', note: '', createdAt: new Date().toISOString() };
      logs = [log, ...logs];
      return { product: products.find((x) => x._id === p._id), log };
    }
  }

  if (area === 'costing') {
    if (!id) {
      return products.map((p) => {
        const c = withCosts(p);
        return { _id: p._id, name: p.name, totalCost: c.totalCost, costPerUnit: c.costPerUnit };
      });
    }
    const p = products.find((x) => x._id === id);
    if (!p) throw new Error('Product not found');
    const c = withCosts(p);
    const warnings = [];
    if (!p.productionQuantity) warnings.push('Units per batch is 0, so the cost per unit cannot be worked out.');
    return {
      product: { _id: p._id, name: p.name, productionQuantity: p.productionQuantity, profitPercentage: p.profitPercentage },
      lines: costLines(p),
      warnings,
      materialCost: c.materialCost,
      labourCost: p.labourCost,
      otherCosts: p.otherCosts,
      totalCost: c.totalCost,
      costPerUnit: c.costPerUnit,
      sellingPrice: c.sellingPrice,
      profitPerUnit: c.sellingPrice === null ? null : c.sellingPrice - c.costPerUnit,
    };
  }

  if (area === 'prices') {
    const q = decodeURIComponent(path.split('?q=')[1] || '').trim().toLowerCase();
    if (!q) throw new Error('Please enter something to search for');
    // "flour": one store failed. "sugar": saved sample prices. Anything else: no results.
    if (q.includes('flour')) return { query: q, results: flourResults, failedStores: ['Store B'], usingSamples: false };
    if (q.includes('sugar')) return { query: q, results: sugarResults, failedStores: [], usingSamples: true };
    return { query: q, results: [], failedStores: [], usingSamples: false };
  }

  if (area === 'settings') {
    if (id === 'export') return { exportedAt: new Date().toISOString(), materials, products, logs };
    if (id === 'inventory') {
      materials = [];
      products = [];
      logs = [];
      return { message: 'All inventory data deleted' };
    }
    if (id === 'account') return { message: 'Account deleted' };
  }
  // Settings gets its mock data when we build that page
  throw new Error('No mock data for ' + method + ' ' + path + ' yet');
}