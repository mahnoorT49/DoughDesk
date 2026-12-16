import * as data from './data';

// In-memory copies so add/edit/delete work while testing
let currentUser = { ...data.user, bakeryName: data.user.bakeryName || '' };
let materials = data.materials.map((m) => ({ ...m }));
let products = data.products.map((p) => ({ ...p }));
let logs = data.logs.map((l) => ({ ...l }));   // in memory, so new activity shows up

// Used to convert between units of the same category (like the real server will)
const FACTOR = {
  g: 1,
  kg: 1000,
  lb: 453.592,
  oz: 28.3495,
  ml: 1,
  l: 1000,
  litre: 1000,
  unit: 1,
  piece: 1,
  dozen: 12,
};
const CATEGORY = {
  g: 'weight',
  kg: 'weight',
  lb: 'weight',
  oz: 'weight',
  ml: 'volume',
  l: 'volume',
  litre: 'volume',
  unit: 'units',
  piece: 'units',
  dozen: 'units',
};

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
    if (id === 'me') return currentUser;
    if (id === 'logout') return { message: 'Logged out' };
    if (id === 'password') {
      // Error case for testing: type "wrong" as the current password
      if (body && body.currentPassword === 'wrong') throw new Error('Current password is incorrect');
      return { message: 'Password changed' };
    }
    // Error case for testing: log in with password "wrong"
    if (id === 'login' && body && body.password === 'wrong') throw new Error('Wrong email or password');
    if (id === 'register' && body) {
      currentUser = {
        ...currentUser,
        name: body.name || currentUser.name,
        email: body.email || currentUser.email,
        bakeryName: body.bakeryName || '',
      };
    }
    return { token: 'mock-token', user: currentUser }; // login and register
  }

  if (area === 'profile') {
    if (method === 'GET') return currentUser;
    if (method === 'PUT' && id === 'email') {
      if (!body?.currentPassword || body.currentPassword === 'wrong') {
        throw new Error('Current password is incorrect');
      }
      const nextEmail = String(body.newEmail || body.email || '').trim().toLowerCase();
      if (!nextEmail) throw new Error('New email is required');
      currentUser = { ...currentUser, email: nextEmail };
      return {
        message: 'Email updated. You have been logged out — please log in again.',
        requiresLogin: true,
        user: currentUser,
      };
    }
    if (method === 'PUT' && id === 'password') {
      if (body && body.currentPassword === 'wrong') throw new Error('Current password is incorrect');
      return {
        message: 'Password changed. You have been logged out — please log in again.',
        requiresLogin: true,
      };
    }
    if (method === 'PUT') {
      const emailChanged = body?.email && body.email.trim().toLowerCase() !== currentUser.email.toLowerCase();
      currentUser = {
        ...currentUser,
        ...(body?.name !== undefined ? { name: body.name } : {}),
        ...(body?.bakeryName !== undefined ? { bakeryName: body.bakeryName } : {}),
        ...(body?.email !== undefined ? { email: body.email } : {}),
      };
      return {
        message: emailChanged ? 'Email updated. You have been logged out — please log in again.' : 'Profile updated',
        requiresLogin: Boolean(emailChanged),
        user: currentUser,
      };
    }
    if (method === 'DELETE') {
      return {
        message: 'Your account will stay for 30 days and after 30 days it will be permanently deleted.',
        requiresLogout: true,
      };
    }
  }

  if (area === 'materials') {
    if (id === 'units') {
      return {
        categories: [
          { category: 'weight', label: 'Weight', units: ['kg', 'g', 'lb', 'oz'] },
          { category: 'volume', label: 'Volume', units: ['l', 'ml'] },
          { category: 'units', label: 'Units', units: ['unit', 'dozen'] },
        ],
        map: { weight: ['kg', 'g', 'lb', 'oz'], volume: ['l', 'ml'], units: ['unit', 'dozen'] },
      };
    }
    if (method === 'GET') return id ? materials.find((m) => m._id === id) : [...materials];
    if (method === 'POST') {
      const m = {
        ...body,
        _id: 'm' + Date.now(),
        stockQuantity: 0,
        averageCost: 0,
      };
      materials.push(m);
      return { userEmail: currentUser.email, material: m };
    }
    if (method === 'PUT') {
      materials = materials.map((m) => (m._id === id ? { ...m, ...body } : m));
      return { message: 'Material updated', material: materials.find((m) => m._id === id) };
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
      const p = { stockQuantity: 0, ...body, _id: 'p' + Date.now() };
      products.push(p);
      return { userEmail: currentUser.email, product: withCosts(p) };
    }
    if (method === 'PUT') {
      products = products.map((p) => (p._id === id ? { ...p, ...body } : p));
      return { message: 'Product updated', product: detail(products.find((p) => p._id === id)) };
    }
    if (method === 'DELETE') {
      products = products.filter((p) => p._id !== id);
      return { message: 'Product deleted' };
    }
  }

  if (area === 'dashboard') {
    return {
      userEmail: currentUser.email,
      bakeryName: currentUser.bakeryName || '',
      title: currentUser.bakeryName ? `${currentUser.bakeryName} at a glance` : 'At a glance',
      materialCount: materials.length,
      productCount: products.length,
      lowStock: materials
        .filter((m) => m.stockQuantity > 0 && m.stockQuantity <= m.lowStockLevel)
        .map((m) => ({ name: m.name, unit: m.unit, stockQuantity: m.stockQuantity, lowStockLevel: m.lowStockLevel })),
      outOfStock: materials.filter((m) => m.stockQuantity === 0).map((m) => ({ name: m.name, unit: m.unit })),
      recentLogs: logs.slice(0, 5),
    };
  }

  if (area === 'inventory') {
    if (method === 'GET') {
      const invProducts = products.map((p) => ({
        ...listRow(p),
        recipeMaterials: p.recipe
          .map((r) => materials.find((m) => m._id === r.material))
          .filter(Boolean)
          .map((m) => ({ _id: m._id, name: m.name, unit: m.unit })),
      }));
      return { materials: [...materials], products: invProducts, logs: logs.slice(0, 20) };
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

      const log = { type: 'produce', itemName: p.name, quantity: qty, unit: 'piece', note: body.note || '', createdAt: new Date().toISOString() };
      logs = [log, ...logs];
      return { product: products.find((x) => x._id === p._id), log };
    }

    if (id === 'sell') {
      const p = products.find((x) => x._id === body.product);
      const qty = Number(body.quantity);
      if (!p) throw new Error('Product not found');
      if (!qty || qty <= 0) throw new Error('Quantity sold must be more than 0');
      if (qty > p.stockQuantity) throw new Error('Not enough ' + p.name + ' in stock: have ' + p.stockQuantity);
      products = products.map((x) => (x._id === p._id ? { ...x, stockQuantity: x.stockQuantity - qty } : x));
      return { message: 'Sale recorded', product: products.find((x) => x._id === p._id) };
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