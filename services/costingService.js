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

    // Cost per unit of the material: the weighted average cost kept by restocking.
    // Materials without one (typed-in rows, old records) use price / purchaseQuantity.
    let costPerMaterialUnit;
    if (material.averageCost !== undefined && material.averageCost !== null) {
      costPerMaterialUnit = num(material.averageCost);
    } else {
      const purchaseQuantity = num(material.purchaseQuantity);
      if (purchaseQuantity <= 0) {
        warnings.push(`${material.name}: purchase quantity is missing, so it was left out of the cost`);
        continue;
      }
      costPerMaterialUnit = num(material.price) / purchaseQuantity;
    }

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