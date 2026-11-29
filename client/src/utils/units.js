// The only units the server accepts (same list for every dropdown)
export const UNITS = ['g', 'kg', 'ml', 'litre', 'piece', 'dozen'];

// Units that can be swapped for each other (the server converts between them)
const GROUPS = [['g', 'kg'], ['ml', 'litre'], ['piece', 'dozen']];

// sameCategoryUnits('kg') gives ['g', 'kg']
export function sameCategoryUnits(unit) {
  return GROUPS.find((g) => g.includes(unit)) || [unit];
}