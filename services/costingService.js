import convert from '../config/units.js';

// small helpers

/** Round a number to 2 decimal places (money). */
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Coerce a possibly missing/invalid value into a finite number (defaults to 0).
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

// The API contract uses "litre"/"piece", but config/units.js only knows
// "l"/"unit". Translate names before calling the converter.
const UNIT_ALIAS = { litre: 'l', liter: 'l', piece: 'unit' };
const toKnownUnit = (u) => UNIT_ALIAS[u] || u;

/**
 * Convert a quantity between units and return a clean number.
 * The underlying convert() returns a string for weights ("0.250")
 * and -1 when conversion is impossible, so we normalise that here.
 * @returns {number|null} converted value, or null if conversion failed
 */
function safeConvert(value, fromUnit, toUnit) {
  const result = Number(convert(value, toKnownUnit(fromUnit), toKnownUnit(toUnit)));
  return Number.isFinite(result) && result >= 0 ? result : null;
}

/**
 * Normalise a product into a consistent shape for the cost calculator.
 * Reads the field names saved by ProductController (otherCost, production)
 * and also the API contract names (otherCosts, productionQuantity).
 * Recipe items accept material/quantityUsed or ObjectId/quantity.
 * Delete the `??` fallbacks once the team settles on one naming.
 */
function readProduct(p = {}) {
  return {
    labourCost: num(p.labourCost),
    otherCosts: num(p.otherCost ?? p.otherCosts),
    sellingPrice: num(p.sellingPrice),
    productionQuantity: num(p.production ?? p.productionQuantity),
    recipe: (p.recipe || []).map((r) => ({
      material: r.material ?? r.ObjectId,
      quantityUsed: num(r.quantityUsed ?? r.quantity),
      unit: r.unit,
    })),
  };
}

/** Extract a material id from either a raw id or a populated material object. */
const materialId = (m) => String(m && m._id ? m._id : m);


// main function

/**
 * Calculate the cost breakdown of a product.
 *
 * @param {object} product   - plain product object (use .lean() in Mongoose)
 * @param {Array}  materials - the user's plain material objects
 *                             (name, unit, price, purchaseQuantity)
 * @returns {object} line items, warnings, and rolled-up cost/profit figures
 */
export function calculateProductCost(product, materials) {
  const p = readProduct(product);
  const allMaterials = materials || [];
  const lines = [];
  const warnings = [];
  let materialCost = 0;

  for (const item of p.recipe) {
    const material = allMaterials.find((m) => String(m._id) === materialId(item.material));

    // Skip materials that no longer exist (deleted or belong to another user).
    if (!material) {
      warnings.push('A material in this recipe no longer exists, so it was left out of the cost');
      continue;
    }

    // Cost per unit of the material = price / purchaseQuantity.
    const purchaseQuantity = num(material.purchaseQuantity);
    if (purchaseQuantity <= 0) {
      warnings.push(`${material.name}: purchase quantity is missing, so it was left out of the cost`);
      continue;
    }
    const costPerMaterialUnit = num(material.price) / purchaseQuantity;

    // Convert the recipe quantity into the material's own unit before costing.
    const converted = safeConvert(item.quantityUsed, item.unit, material.unit);
    if (converted === null) {
      warnings.push(
        `${material.name}: ${item.unit} cannot be converted to ${material.unit}, so it was left out of the cost`
      );
      continue;
    }

    const lineCost = converted * costPerMaterialUnit;
    materialCost += lineCost;
    lines.push({
      materialName: material.name,
      quantityUsed: item.quantityUsed,
      unit: item.unit,
      cost: round2(lineCost),
    });
  }

  const totalCost = materialCost + p.labourCost + p.otherCosts;

  // Guard against division by zero when production quantity isn't set.
  const costPerUnit = p.productionQuantity > 0 ? totalCost / p.productionQuantity : null;

  // Profit per unit only makes sense when we have both a price and a cost.
  const profitPerUnit =
    p.sellingPrice > 0 && costPerUnit !== null ? p.sellingPrice - costPerUnit : null;

  return {
    lines,
    warnings,
    materialCost: round2(materialCost),
    labourCost: round2(p.labourCost),
    otherCosts: round2(p.otherCosts),
    totalCost: round2(totalCost),
    costPerUnit: costPerUnit === null ? null : round2(costPerUnit),
    sellingPrice: round2(p.sellingPrice),
    profitPerUnit: profitPerUnit === null ? null : round2(profitPerUnit),
  };
}

// selling price from a profit percentage

/**
 * Derive a selling price from a cost and a desired profit margin.
 *
 * Uses the teacher's formula: f = (100 * c) / (100 - p), where
 *   c = cost per unit, p = profit as a percentage OF THE SELLING PRICE,
 *   f = final selling price.
 *
 * Note: p is a *margin* (share of the price that is profit), not a *markup*
 * on cost — a markup would be c * (1 + p/100) and yields a lower price.
 *
 * @returns {number|null} selling price, or null if inputs are invalid
 *                        (missing cost, or p outside [0, 100)).
 */
export function calculateSellingPrice(costPerUnit, profitPercent) {
  const c = Number(costPerUnit);
  const p = Number(profitPercent);
  if (costPerUnit === null || costPerUnit === undefined || profitPercent === null || profitPercent === undefined) return null;
  if (!Number.isFinite(c) || !Number.isFinite(p) || c < 0 || p < 0 || p >= 100) return null;
  return round2((100 * c) / (100 - p));
}

/**
 * Reverse of calculateSellingPrice: what profit margin (% of selling price)
 * does a given price produce?
 *
 * Formula: p = 100 * (f - c) / f
 *
 * @returns {number|null} profit percent, or null when price is missing/zero.
 */
export function calculateProfitPercent(costPerUnit, sellingPrice) {
  const c = Number(costPerUnit);
  const f = Number(sellingPrice);
  if (costPerUnit === null || costPerUnit === undefined) return null;
  if (!Number.isFinite(c) || !Number.isFinite(f) || f <= 0) return null;
  return round2((100 * (f - c)) / f);
}

/**
 * Resolves up-to-date cost, sellingPrice, profitPercentage, and profitPerUnit.
 * Uses product.profitPercentage (or profitOverride when supplied) so profit % stays fixed
 * and sellingPrice/profitPerUnit recalculate from the latest material costs (returning null
 * until every ingredient in the recipe has a recorded purchase quantity).
 */
export function resolveProductPricing(product, materials, profitOverride = undefined) {
  const cost = calculateProductCost(product, materials);
  const rawProfit = profitOverride !== undefined ? profitOverride : product?.profitPercentage;
  const hasStoredProfit =
    rawProfit !== null &&
    rawProfit !== undefined &&
    Number.isFinite(Number(rawProfit));

  if (!hasStoredProfit) {
    return {
      cost,
      hasStoredProfit: false,
      profitPercentage: calculateProfitPercent(cost.costPerUnit, product?.sellingPrice),
      sellingPrice: cost.sellingPrice,
      profitPerUnit: cost.profitPerUnit,
    };
  }

  const profitPercentage = Number(rawProfit);
  const hasUnpricedMaterial = cost.warnings.some((w) =>
    w.includes('purchase quantity is missing')
  );

  if (cost.costPerUnit === null || hasUnpricedMaterial) {
    return {
      cost,
      hasStoredProfit: true,
      profitPercentage,
      sellingPrice: null,
      profitPerUnit: null,
    };
  }

  const sellingPrice = calculateSellingPrice(cost.costPerUnit, profitPercentage);
  const profitPerUnit =
    sellingPrice !== null && cost.costPerUnit !== null
      ? round2(sellingPrice - cost.costPerUnit)
      : null;

  return {
    cost,
    hasStoredProfit: true,
    profitPercentage,
    sellingPrice,
    profitPerUnit,
  };
}

const round3 = (n) => Math.round((n + Number.EPSILON) * 1000) / 1000;

export function convertUnit(value, fromUnit, toUnit) {
  return safeConvert(value, fromUnit, toUnit);
}

/**
 * Checks whether the user has enough materials in stock to produce `quantity` units
 * of `product`, including optional material `wastage` items from the product's recipe.
 * Returns { ok: false, message } or { ok: true, materialDeductions, recipeLogs, wastageLogs }.
 */
export function checkProductionMaterials(product, quantity, materials = [], wastage = []) {
  const p = readProduct(product);
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, message: 'Production quantity must be greater than 0' };
  }
  if (!(p.productionQuantity > 0)) {
    return { ok: false, message: `Set units per batch for ${product.name} first` };
  }

  const totalNeededByMaterialId = new Map();
  const materialById = new Map();
  const recipeLogs = [];
  const wastageLogs = [];

  for (const item of p.recipe) {
    const mat = materials.find((m) => String(m._id) === materialId(item.material));
    if (!mat) {
      return { ok: false, message: `A material in the recipe of ${product.name} no longer exists` };
    }

    const usedInRecipeUnit = (item.quantityUsed * qty) / p.productionQuantity;
    const neededInStockUnit = safeConvert(usedInRecipeUnit, item.unit, mat.unit);
    if (neededInStockUnit === null) {
      return {
        ok: false,
        message: `Wrong unit for ${mat.name}: recipe uses ${item.unit}, stock is in ${mat.unit}`,
      };
    }

    const idKey = String(mat._id);
    materialById.set(idKey, mat);
    totalNeededByMaterialId.set(idKey, (totalNeededByMaterialId.get(idKey) || 0) + neededInStockUnit);

    recipeLogs.push({
      material: mat._id,
      quantity: round3(usedInRecipeUnit),
      unit: item.unit,
      quantityInStockUnit: round3(neededInStockUnit),
      note: `Used to make ${qty} ${product.name}`,
    });
  }

  for (const w of wastage || []) {
    if (!w || !w.material) continue;
    const rawMat = String(w.material).trim();
    const mat =
      materials.find((m) => String(m._id) === rawMat) ||
      materials.find((m) => String(m.name).trim().toLowerCase() === rawMat.toLowerCase());

    if (!mat) {
      return { ok: false, message: `Wastage material "${rawMat}" was not found in inventory` };
    }

    const inRecipe = p.recipe.some((r) => materialId(r.material) === String(mat._id));
    if (!inRecipe) {
      return { ok: false, message: `${mat.name} is not in the recipe of ${product.name}` };
    }

    const wasteQty = Number(w.quantity);
    if (!Number.isFinite(wasteQty) || wasteQty <= 0) {
      return { ok: false, message: `Wastage quantity for ${mat.name} must be more than 0` };
    }

    const wasteUnit = w.unit || mat.unit;
    const wastedInStockUnit = safeConvert(wasteQty, wasteUnit, mat.unit);
    if (wastedInStockUnit === null) {
      return {
        ok: false,
        message: `Wrong wastage unit for ${mat.name}: ${wasteUnit} cannot convert to ${mat.unit}`,
      };
    }

    const idKey = String(mat._id);
    materialById.set(idKey, mat);
    totalNeededByMaterialId.set(idKey, (totalNeededByMaterialId.get(idKey) || 0) + wastedInStockUnit);

    wastageLogs.push({
      material: mat._id,
      quantity: round3(wasteQty),
      unit: wasteUnit,
      quantityInStockUnit: round3(wastedInStockUnit),
      note: w.note || `Wastage while making ${qty} ${product.name}`,
    });
  }

  const materialDeductions = [];
  for (const [idKey, neededRaw] of totalNeededByMaterialId.entries()) {
    const mat = materialById.get(idKey);
    const needed = round3(neededRaw);
    const available = Number(mat.stock ?? mat.stockQuantity ?? 0);

    if (needed > available) {
      return {
        ok: false,
        message: `Not enough ${mat.name} in stock: need ${needed} ${mat.unit}, have ${available} ${mat.unit}`,
      };
    }

    materialDeductions.push({
      material: mat,
      deducted: needed,
      newStock: round3(available - needed),
    });
  }

  return { ok: true, materialDeductions, recipeLogs, wastageLogs };
}