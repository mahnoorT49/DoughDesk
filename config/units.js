let weight = { kg: 1, g: 1000, lb: 2.204623, oz: 35.273968 };
let volume = { l: 1, ml: 1000 };
let units = { unit: 12, dozen: 1 };

export const UNIT_CATEGORIES = {
	weight: Object.keys(weight),
	volume: Object.keys(volume),
	units: Object.keys(units),
};

export const ALL_UNITS = [
	...UNIT_CATEGORIES.weight,
	...UNIT_CATEGORIES.volume,
	...UNIT_CATEGORIES.units,
];

export function getUnitCategory(unit) {
	const normalized = unit === 'litre' ? 'l' : unit === 'piece' ? 'unit' : unit;
	for (const [category, list] of Object.entries(UNIT_CATEGORIES)) {
		if (list.includes(normalized)) return category;
	}
	return null;
}

export function getSameCategoryUnits(unit) {
	const category = getUnitCategory(unit);
	return category ? UNIT_CATEGORIES[category] : [];
}

export function getUnitCategoriesList() {
	return [
		{ category: 'weight', label: 'Weight', units: UNIT_CATEGORIES.weight },
		{ category: 'volume', label: 'Volume', units: UNIT_CATEGORIES.volume },
		{ category: 'units', label: 'Units', units: UNIT_CATEGORIES.units },
	];
}

export default function convert(value, from, to) {
	if (from in weight && to in weight) {
		return (value / weight[from] * weight[to]).toFixed(3);
	}
	else if (from in volume && to in volume) {
		return (value / volume[from] * volume[to]);
	}
	else if (from in units && to in units) {
		return (value / units[from] * units[to]);
	}
	else {
		return -1;
	}
}
