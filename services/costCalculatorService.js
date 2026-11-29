// services/costCalculatorService.js - the Costing page calculator.
// Takes what the user typed in the form, checks it, and works out the costs.
// Pure functions: no Express, no database, so they are easy to test.
import {
  calculateProductCost,
  calculateSellingPrice,
  calculateProfitPercent,
} from './costingService.js';

// An error that carries the HTTP status to send back (400 = the form has a mistake)
export class InputError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

const UNITS = ['g', 'kg', 'ml', 'litre', 'piece', 'dozen'];

// Read a number from the form. Missing values use defaultValue (or fail if required).
function readNumber(value, label, { positive = false, required = false, defaultValue = 0 } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new InputError(`${label} is required`);
    return defaultValue;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new InputError(`${label} must be a number`);
  if (positive && n <= 0) throw new InputError(`${label} must be more than 0`);
  if (!positive && n < 0) throw new InputError(`${label} cannot be negative`);
  return n;
}

/**
 * The shape the API sends for a cost breakdown (used by both costing routes).
 * The service says "quantityUsed", the API contract says "quantity": both are sent.
 */
export function toBreakdown(cost) {
  return {
    lines: cost.lines.map((l) => ({
      materialName: l.materialName, quantity: l.quantityUsed, quantityUsed: l.quantityUsed, unit: l.unit, cost: l.cost,
    })),
    warnings: cost.warnings,
    materialCost: cost.materialCost,
    labourCost: cost.labourCost,
    otherCosts: cost.otherCosts,
    totalCost: cost.totalCost,
    costPerUnit: cost.costPerUnit,
    sellingPrice: cost.sellingPrice,
    profitPerUnit: cost.profitPerUnit,
  };
}

/**
 * Calculate from the form.
 *
 * body: {
 *   recipe: [ { material: "<saved material id>", quantityUsed, unit }          <- a saved material
 *           | { name, price, purchaseQuantity, materialUnit?, quantityUsed, unit } ]  <- typed in by hand
 *   labourCost, otherCosts, productionQuantity,
 *   sellingPrice   (optional: gives the profit you would make)
 *   profitPercent  (optional: gives the selling price you should charge)
 * }
 * @param {object} body            what the form sent
 * @param {Array}  savedMaterials  the logged-in user's saved materials (plain objects)
 */
export function calculateFromForm(body = {}, savedMaterials = []) {
  const labourCost = readNumber(body.labourCost, 'Labour cost');
  const otherCosts = readNumber(body.otherCosts, 'Other costs');
  const productionQuantity = readNumber(body.productionQuantity, 'Units made');
  const sellingPrice = readNumber(body.sellingPrice, 'Selling price');

  const lines = body.recipe === undefined ? [] : body.recipe;
  if (!Array.isArray(lines)) throw new InputError('Recipe must be a list');

  // Build the material list the costing function needs, and the recipe that points at it
  const materials = [...savedMaterials];
  const recipe = lines.map((line, i) => {
    if (!line || typeof line !== 'object') throw new InputError(`Recipe row ${i + 1} is not valid`);
    const quantityUsed = readNumber(line.quantityUsed, `Quantity in row ${i + 1}`, { positive: true, required: true });
    if (!UNITS.includes(line.unit)) throw new InputError(`Unit in row ${i + 1} must be one of: ${UNITS.join(', ')}`);

    // A saved material, picked by id
    if (line.material) {
      if (!savedMaterials.some((m) => String(m._id) === String(line.material))) {
        throw new InputError(`Material in row ${i + 1} was not found`);
      }
      return { material: line.material, quantityUsed, unit: line.unit };
    }

    // A material typed in by hand: needs its own name and price
    const name = typeof line.name === 'string' ? line.name.trim() : '';
    if (!name) throw new InputError(`Choose a material or type a name in row ${i + 1}`);
    const id = `typed-${i}`;
    materials.push({
      _id: id,
      name,
      unit: UNITS.includes(line.materialUnit) ? line.materialUnit : line.unit,
      price: readNumber(line.price, `Price in row ${i + 1}`, { required: true }),
      purchaseQuantity: readNumber(line.purchaseQuantity, `Purchase quantity in row ${i + 1}`, { positive: true, required: true }),
    });
    return { material: id, quantityUsed, unit: line.unit };
  });

  const cost = calculateProductCost({ labourCost, otherCosts, productionQuantity, sellingPrice, recipe }, materials);
  const result = toBreakdown(cost);

  // Profit as a percent of the selling price, when a selling price was typed
  result.profitPercent = sellingPrice > 0 ? calculateProfitPercent(cost.costPerUnit, sellingPrice) : null;

  // The price to charge for a wanted profit percent
  result.suggestedSellingPrice = null;
  if (body.profitPercent !== undefined && body.profitPercent !== null && body.profitPercent !== '') {
    const p = readNumber(body.profitPercent, 'Profit percent');
    if (p >= 100) throw new InputError('Profit percent must be less than 100');
    result.suggestedSellingPrice = calculateSellingPrice(cost.costPerUnit, p);
  }
  return result;
}
