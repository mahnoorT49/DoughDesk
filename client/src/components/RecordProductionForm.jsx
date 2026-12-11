import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { blockDecimalKey, isWholeNumber, sameCategoryUnits } from '../utils/units';
import Modal from './Modal';
import Alert from './Alert';
import Field from './FormField';

// products comes from the Inventory page (GET /inventory)
export default function RecordProductionForm({ products, onClose, onDone }) {
  const [product, setProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [hasWastage, setHasWastage] = useState(false);
  const nextKey = useRef(1);
  const [wastage, setWastage] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // No products yet: send the user to add one first
  if (products.length === 0) {
    return (
      <Modal title="Record Production" onClose={onClose} wide>
        <div className="warning-box">
          You need at least one product before you can record production.{' '}
          <Link to="/products">Go to Products</Link>
        </div>
      </Modal>
    );
  }

  const selectedProduct = products.find((p) => p._id === product);
  const recipeMaterials = selectedProduct?.recipeMaterials || [];

  function selectProduct(id) {
    setProduct(id);
    setWastage([]);
    setHasWastage(false);
  }

  function toggleWastage(checked) {
    setHasWastage(checked);
    if (checked && wastage.length === 0) {
      setWastage([{ key: nextKey.current++, material: '', quantity: '', unit: '', note: '' }]);
    }
    if (!checked) {
      setWastage([]);
    }
  }

  function addWastageRow() {
    setWastage([...wastage, { key: nextKey.current++, material: '', quantity: '', unit: '', note: '' }]);
  }

  function removeWastageRow(key) {
    const next = wastage.filter((w) => w.key !== key);
    setWastage(next);
    if (next.length === 0) setHasWastage(false);
  }

  function chooseWastageMaterial(key, materialId) {
    const mat = recipeMaterials.find((m) => m._id === materialId);
    setWastage(
      wastage.map((w) =>
        w.key === key ? { ...w, material: materialId, unit: mat ? mat.unit : '' } : w
      )
    );
  }

  function changeWastageRow(key, field, value) {
    setWastage(wastage.map((w) => (w.key === key ? { ...w, [field]: value } : w)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (hasWastage && wastage.some((w) => w.material && w.unit === 'unit' && !isWholeNumber(w.quantity))) {
      setError('Wastage quantity must be a whole number when the unit is unit.');
      return;
    }

    setBusy(true);

    const wastagePayload = hasWastage
      ? wastage
          .filter((w) => w.material)
          .map((w) => ({
            material: w.material,
            quantity: Number(w.quantity),
            unit: w.unit,
            ...(w.note.trim() ? { note: w.note.trim() } : {}),
          }))
      : [];

    try {
      await api('/inventory/produce', {
        method: 'POST',
        body: {
          product,
          quantity: Number(quantity),
          hasWastage,
          wastage: wastagePayload,
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      const name = selectedProduct.name;
      onDone('Recorded ' + quantity + ' × ' + name + '. The materials used were taken out of stock.');
    } catch (err) {
      setError(err.message);   // e.g. "Not enough Flour in stock"
      setBusy(false);
    }
  }

  return (
    <Modal title="Record Production" onClose={onClose} wide>
      <form className="form-block" onSubmit={handleSubmit}>
        <Alert type="error" onClose={() => setError('')}>{error}</Alert>

        <Field id="product" label="Product:">
          <select id="product" name="product" required value={product} onChange={(e) => selectProduct(e.target.value)}>
            <option value="">Select product</option>
            {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </Field>

        <Field id="quantity" label="Quantity:">
          <input id="quantity" name="quantity" type="number" min="1" step="1" required
            value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </Field>

        <Field id="production-note" label="Note:" required={false}>
          <input id="production-note" name="note" type="text" placeholder="Optional batch note"
            value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>

        {recipeMaterials.length > 0 && (
          <div className="form-row">
            <label htmlFor="hasWastage">Material wastage:</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '38px' }}>
              <input
                id="hasWastage"
                type="checkbox"
                checked={hasWastage}
                onChange={(e) => toggleWastage(e.target.checked)}
                style={{ width: '18px', height: '18px' }}
              />
              <span>Record extra wasted materials</span>
              {hasWastage && (
                <button type="button" className="btn-secondary btn-small" onClick={addWastageRow}>
                  Add Wastage
                </button>
              )}
            </div>
          </div>
        )}

        {hasWastage && (
          <div className="recipe-list">
            {wastage.map((w) => {
              const mat = recipeMaterials.find((m) => m._id === w.material);
              const unitOptions = mat
                ? (mat.interchangeableUnits?.length ? mat.interchangeableUnits : sameCategoryUnits(mat.unit))
                : [];

              return (
                <div className="recipe-row" key={w.key}>
                  <div className="recipe-material">
                    <label htmlFor={'waste-mat-' + w.key}>Material</label>
                    <select id={'waste-mat-' + w.key} required value={w.material}
                      onChange={(e) => chooseWastageMaterial(w.key, e.target.value)}>
                      <option value="">Select material</option>
                      {recipeMaterials.map((m) => (
                        <option key={m._id} value={m._id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={'waste-qty-' + w.key}>Wasted</label>
                    <input id={'waste-qty-' + w.key} type="number"
                      min={w.unit === 'unit' ? '1' : '0.001'}
                      step={w.unit === 'unit' ? '1' : '0.001'}
                      onKeyDown={w.unit === 'unit' ? blockDecimalKey : undefined}
                      required
                      value={w.quantity} onChange={(e) => changeWastageRow(w.key, 'quantity', e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor={'waste-unit-' + w.key}>Unit</label>
                    <select id={'waste-unit-' + w.key} required value={w.unit}
                      onChange={(e) => changeWastageRow(w.key, 'unit', e.target.value)}>
                      <option value="">Unit</option>
                      {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <button type="button" className="remove-btn" aria-label="Remove wastage"
                    onClick={() => removeWastageRow(w.key)}>×</button>
                </div>
              );
            })}
          </div>
        )}

        <div className="form-submit">
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Record Production'}</button>
        </div>
      </form>
    </Modal>
  );
}
