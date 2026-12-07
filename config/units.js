// the units the whole app accepts (same list as the API contract)
export const UNITS = ['g', 'kg', 'ml', 'litre', 'piece', 'dozen'];

// units that can be swapped for each other
const GROUPS = [['g', 'kg'], ['ml', 'litre'], ['piece', 'dozen']];
export function sameKind(a, b) {
	return GROUPS.some((g) => g.includes(a) && g.includes(b));
}

let weight = {kg: 1, g: 1000, lb: 2.204623, oz: 35.273968};
let volume = {l: 1, ml: 1000};
let units = {unit: 12, dozen: 1};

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

// how many g / ml / pieces one of each unit is (only compared within the same kind)
const SIZE = { g: 1, kg: 1000, ml: 1, litre: 1000, piece: 1, dozen: 12 };

// 2 kg -> 2000 g. Returns null when the two units are not the same kind (e.g. g and ml).
export function convertQuantity(value, from, to) {
	if (!sameKind(from, to)) return null;
	return value * SIZE[from] / SIZE[to];
}
