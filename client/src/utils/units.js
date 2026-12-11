import { api } from '../api';

// Default unit categories matching backend config/units.js
export const DEFAULT_UNIT_MAP = {
  weight: ['kg', 'g', 'lb', 'oz'],
  volume: ['l', 'ml'],
  units: ['unit', 'dozen'],
};

export const UNITS = [
  ...DEFAULT_UNIT_MAP.weight,
  ...DEFAULT_UNIT_MAP.volume,
  ...DEFAULT_UNIT_MAP.units,
];

const UNIT_ALIASES = {
  litre: 'l',
  liter: 'l',
  piece: 'unit',
};

function normalizeUnit(unit) {
  return UNIT_ALIASES[unit] || unit;
}

export function round2(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function isWholeNumber(value) {
  if (value === '' || value === null || value === undefined) return false;
  const n = Number(value);
  return Number.isFinite(n) && Number.isInteger(n);
}

export function blockDecimalKey(e) {
  if (e.key === '.' || e.key === ',') {
    e.preventDefault();
  }
}

// Formats quantities; for "dozen", rounds to 2 digits and shows equivalent units in brackets
export function formatQuantity(value, unit, { showUnit = true } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return showUnit && unit ? `${value} ${unit}` : String(value);

  if (unit === 'dozen') {
    const rounded = round2(n);
    const unitsCount = round2(n * 12);
    const base = showUnit ? `${rounded} dozen` : String(rounded);
    return `${base} (${unitsCount} ${unitsCount === 1 ? 'unit' : 'units'})`;
  }

  const cleaned = Math.round((n + Number.EPSILON) * 1000) / 1000;
  return showUnit && unit ? `${cleaned} ${unit}` : String(cleaned);
}

// sameCategoryUnits('kg', unitMap) gives ['kg', 'g', 'lb', 'oz']
export function sameCategoryUnits(unit, unitMap = DEFAULT_UNIT_MAP) {
  if (!unit) return [];
  const normalized = normalizeUnit(unit);
  const groups = Object.values(unitMap || DEFAULT_UNIT_MAP);
  const group = groups.find((g) => g.includes(normalized));
  if (!group) return [unit];
  return group.includes(unit) ? group : [...group, unit];
}

// Loads unit categories from GET /api/materials/units with safe local fallback
export async function fetchUnitCategories() {
  try {
    const data = await api('/materials/units');
    if (data && data.map && Array.isArray(data.categories)) {
      const units = Object.values(data.map).flat();
      return { categories: data.categories, map: data.map, units };
    }
  } catch {
    // Fallback to defaults matching config/units.js
  }
  return {
    categories: [
      { category: 'weight', label: 'Weight', units: DEFAULT_UNIT_MAP.weight },
      { category: 'volume', label: 'Volume', units: DEFAULT_UNIT_MAP.volume },
      { category: 'units', label: 'Units', units: DEFAULT_UNIT_MAP.units },
    ],
    map: DEFAULT_UNIT_MAP,
    units: UNITS,
  };
}
