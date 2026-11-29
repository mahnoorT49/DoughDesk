// Only the one thing CostingController uses from mongoose
export default { isValidObjectId: (v) => /^[a-f0-9]{24}$/i.test(String(v)) };
