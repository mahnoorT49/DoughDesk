// A tiny stand-in for a Mongoose model: find / findOne / countDocuments with sort, limit, lean.
export function makeFakeModel(rows) {
  const matches = (filter) => rows.filter((r) => Object.entries(filter || {}).every(([k, v]) => String(r[k]) === String(v)));

  // behaves like a Mongoose query: chainable, and "await"-able
  const query = (getList, single = false) => {
    let list = getList();
    const q = {
      sort(spec) {
        const [key, dir] = Object.entries(spec)[0];
        list = [...list].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * dir);
        return q;
      },
      limit(n) { list = list.slice(0, n); return q; },
      lean() { return q; },
      then(resolve, reject) { return Promise.resolve(single ? list[0] || null : list).then(resolve, reject); },
    };
    return q;
  };

  return {
    find: (filter) => query(() => matches(filter).map((r) => ({ ...r }))),
    findOne: (filter) => query(() => matches(filter).map((r) => ({ ...r })), true),
    countDocuments: async (filter) => matches(filter).length,
  };
}
