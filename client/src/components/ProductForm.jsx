import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { DEFAULT_UNIT_MAP, UNITS, blockDecimalKey, fetchUnitCategories, isWholeNumber, round2, sameCategoryUnits } from '../utils/units';
import Modal from './Modal';
import Alert from './Alert';
import { FormSkeleton } from './Skeleton';
import Field from './FormField';

// Pass `product` (either summary with _id or full detail) to edit, or omit to add.
export default function ProductForm({ product, onClose, onSaved }) {
  const isEdit = Boolean(product);
  const [materials, setMaterials] = useState(null);   // for the recipe dropdowns
  const [unitMap, setUnitMap] = useState(DEFAULT_UNIT_MAP);
  const [form, setForm] = useState({
    name: '',
    productionQuantity: '',
    labourCost: 0,
    otherCosts: 0,
    profitPercentage: '',
  });
  // The recipe is a list of rows kept in state. "key" just identifies a row.
  const nextKey = useRef(1);
  const [recipe, setRecipe] = useState([{ key: 0, material: '', quantityUsed: '', unit: '' }]);
  const [ready, setReady] = useState(!isEdit);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Load materials, unit categories, and (when editing) full product details
  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [mats, unitInfo, detail] = await Promise.all([
          api('/materials'),
          fetchUnitCategories(),
          isEdit && !Array.isArray(product.recipe) ? api('/products/' + product._id) : Promise.resolve(product),
        ]);
        if (!active) return;

        setMaterials(mats);
        if (unitInfo?.map) setUnitMap(unitInfo.map);

        if (isEdit && detail) {
          setForm({
            name: detail.name || '',
            productionQuantity: detail.productionQuantity ?? '',
            labourCost: detail.labourCost != null ? round2(detail.labourCost) : 0,
            otherCosts: detail.otherCosts != null ? round2(detail.otherCosts) : 0,
            profitPercentage: detail.profitPercentage != null ? round2(detail.profitPercentage) : 0,
          });

          const loadedRows = (detail.recipe || []).map((r, idx) => ({
            key: idx,
            material: typeof r.material === 'object' ? r.material._id : r.material,
            quantityUsed: (r.quantityUsed ?? r.quantity) != null ? round2(r.quantityUsed ?? r.quantity) : '',
            unit: r.unit || '',
          }));
          nextKey.current = loadedRows.length + 1;
          setRecipe(
            loadedRows.length > 0 ? loadedRows : [{ key: 0, material: '', quantityUsed: '', unit: '' }]
          );
          setReady(true);
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [isEdit, product]);

  // Typing in one of the normal fields
  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Recipe row helpers
  function addRow() {
    setRecipe([...recipe, { key: nextKey.current++, material: '', quantityUsed: '', unit: '' }]);
  }
  function removeRow(key) {
    setRecipe(recipe.filter((r) => r.key !== key));
  }
  function changeRow(key, field, value) {
    setRecipe(recipe.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }
  // Choosing a material also fills in that material's unit
  function chooseMaterial(key, id) {
    const m = materials.find((x) => x._id === id);
    setRecipe(recipe.map((r) => (r.key === key ? { ...r, material: id, unit: m ? m.unit : '' } : r)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    // Same material twice? (the dropdown already greys these out, this is a safety net)
    const ids = recipe.map((r) => r.material);
    if (new Set(ids).size !== ids.length) {
      setError('Each material can only be used once in a recipe.');
      return;
    }

    if (recipe.some((r) => r.unit === 'unit' && !isWholeNumber(r.quantityUsed))) {
      setError('Recipe quantity must be a whole number when the unit is unit.');
      return;
    }

    setBusy(true);
    const body = {
      name: form.name.trim(),
      productionQuantity: Number(form.productionQuantity),
      labourCost: Number(form.labourCost),
      otherCosts: Number(form.otherCosts),
      profitPercentage: Number(form.profitPercentage),
      recipe: recipe.map((r) => ({ material: r.material, quantityUsed: Number(r.quantityUsed), unit: r.unit })),
    };

    try {
      if (isEdit) {
        await api('/products/' + product._id, { method: 'PUT', body });
        onSaved('Product updated.');
      } else {
        await api('/products', { method: 'POST', body });
        onSaved('Product added.');
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const title = isEdit ? 'Edit Product' : 'Register Product';

  // Still loading the materials or product detail (or they failed to load)
  if (!materials || !ready) {
    return (
      <Modal title={title} onClose={onClose} wide>
        {error ? <Alert type="error" onClose={() => setError('')}>{error}</Alert> : <FormSkeleton rows={5} showRecipe />}
      </Modal>
    );
  }

  // A recipe needs materials, so send the user to add some first
  if (materials.length === 0) {
    return (
      <Modal title={title} onClose={onClose} wide>
        <div className="warning-box">
          You need at least one material before you can add a product.{' '}
          <Link to="/materials">Go to Materials</Link>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={title} onClose={onClose} wide>
      <form className="form-block" onSubmit={handleSubmit}>
        <Alert type="error" onClose={() => setError('')}>{error}</Alert>

        <Field id="name" label="Name:">
          <input id="name" name="name" type="text" required value={form.name} onChange={change} />
        </Field>

        <Field id="productionQuantity" label="Units per batch:">
          <input id="productionQuantity" name="productionQuantity" type="number" min="1" step="1" required
            value={form.productionQuantity} onChange={change} />
        </Field>

        <Field id="labourCost" label="Labour cost (PKR):">
          <input id="labourCost" name="labourCost" type="number" min="0" step="0.01" required
            value={form.labourCost} onChange={change} />
        </Field>

        <Field id="otherCosts" label="Other costs (PKR):">
          <input id="otherCosts" name="otherCosts" type="number" min="0" step="0.01" required
            value={form.otherCosts} onChange={change} />
        </Field>

        <Field id="profitPercentage" label="Profit percentage:" suffix="%">
          <input id="profitPercentage" name="profitPercentage" type="number" min="0" max="99.9" step="0.1" required
            value={form.profitPercentage} onChange={change} />
        </Field>

        {/* Recipe: one row per material */}
        <div className="form-row">
          <label>Materials:</label>
          <div>
            <button type="button" className="btn-primary add-row-btn" onClick={addRow}>Add Material</button>
          </div>
        </div>

        <div className="recipe-list">
          {recipe.map((r) => {
            const selectedMaterial = materials.find((m) => m._id === r.material);
            const rowUnits = selectedMaterial
              ? sameCategoryUnits(selectedMaterial.unit, unitMap)
              : UNITS;
            const unitOptions = r.unit && !rowUnits.includes(r.unit) ? [r.unit, ...rowUnits] : rowUnits;

            return (
              <div className="recipe-row" key={r.key}>
                <div className="recipe-material">
                  <label htmlFor={'material-' + r.key}>Material</label>
                  <select id={'material-' + r.key} required value={r.material}
                    onChange={(e) => chooseMaterial(r.key, e.target.value)}>
                    <option value="">Select material</option>
                    {materials.map((m) => (
                      <option key={m._id} value={m._id}
                        // greyed out if another row already uses this material
                        disabled={recipe.some((o) => o.key !== r.key && o.material === m._id)}>
                        {m.name} ({m.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={'qty-' + r.key}>Quantity</label>
                  <input id={'qty-' + r.key} type="number"
                    min={r.unit === 'unit' ? '1' : '0.01'}
                    step={r.unit === 'unit' ? '1' : '0.01'}
                    onKeyDown={r.unit === 'unit' ? blockDecimalKey : undefined}
                    required
                    value={r.quantityUsed} onChange={(e) => changeRow(r.key, 'quantityUsed', e.target.value)} />
                </div>
                <div>
                  <label htmlFor={'unit-' + r.key}>Unit</label>
                  <select id={'unit-' + r.key} required value={r.unit}
                    onChange={(e) => changeRow(r.key, 'unit', e.target.value)}>
                    <option value="">Unit</option>
                    {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <button type="button" className="remove-btn" aria-label="Remove material"
                  disabled={recipe.length === 1} onClick={() => removeRow(r.key)}>×</button>
              </div>
            );
          })}
        </div>

        <div className="form-submit">
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Saving...' : isEdit ? 'Save Changes' : 'Register Product'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
