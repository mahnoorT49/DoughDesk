// TEMPORARY test helper. Swaps the real models, login and mongoose for fakes,
// only when the dev server / self-check is run. Delete scripts/dev when Khadija's code is in.
const fake = (name) => new URL(`./${name}`, import.meta.url).href;

export async function resolve(specifier, context, nextResolve) {
  const model = specifier.match(/models\/(Material|Product|StockLog)\.js$/);
  if (model) return { url: fake(`fake${model[1]}.js`), shortCircuit: true };
  if (/middleware\/auth\.js$/.test(specifier)) return { url: fake('fakeAuth.js'), shortCircuit: true };
  if (specifier === 'mongoose') return { url: fake('fakeMongoose.js'), shortCircuit: true };
  return nextResolve(specifier, context);
}
