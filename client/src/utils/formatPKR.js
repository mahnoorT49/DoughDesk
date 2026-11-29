// 1250 becomes "PKR 1,250.00"; null becomes "Not available"
export function formatPKR(value) {
  if (value === null || value === undefined) return 'Not available';
  return 'PKR ' + Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// 150 and "kg" become "PKR 150.00 per kg"; a missing cost becomes "Not available"
export function formatCostPerUnit(cost, unit) {
  if (cost === null || cost === undefined) return 'Not available';
  return formatPKR(cost) + ' per ' + unit;
}