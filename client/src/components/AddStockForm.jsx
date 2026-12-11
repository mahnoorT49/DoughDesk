import { useState } from 'react';
import { api } from '../api';
import { blockDecimalKey, isWholeNumber, sameCategoryUnits } from '../utils/units';
import Modal from './Modal';
import Alert from './Alert';
import Field from './FormField';

// material is the row the user clicked "Add Stock" on
export default function AddStockForm({ material, onClose, onDone }) {
  const unitOptions = material.interchangeableUnits?.length
    ? material.interchangeableUnits
    : sameCategoryUnits(material.unit);

  const [form, setForm] = useState({ quantity: '', unit: material.unit, cost: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.unit === 'unit' && !isWholeNumber(form.quantity)) {
      setError('Quantity must be a whole number when the unit is unit.');
      return;
    }

    setBusy(true);

    // The server converts the unit, updates the stock and works out the new average cost
    const body = {
      material: material._id,
      quantity: Number(form.quantity),
      unit: form.unit,
      cost: Number(form.cost),
    };

    try {
      await api('/inventory/restock', { method: 'POST', body });
      onDone('Added ' + form.quantity + ' ' + form.unit + ' of ' + material.name + ' to stock.');
    } catch (err) {
      setError(err.message);   // e.g. "Wrong unit"
      setBusy(false);
    }
  }

  const wholeOnly = form.unit === 'unit';

  return (
    <Modal title="Add Stock" onClose={onClose} wide>
      <form className="form-block" onSubmit={handleSubmit}>
        <Alert type="error" onClose={() => setError('')}>{error}</Alert>

        <Field id="stock-material" label="Material:" required={false}>
          <input id="stock-material" value={material.name} readOnly />
        </Field>

        <Field id="quantity" label="Quantity:">
          <input
            id="quantity"
            name="quantity"
            type="number"
            min={wholeOnly ? '1' : '0.001'}
            step={wholeOnly ? '1' : '0.001'}
            onKeyDown={wholeOnly ? blockDecimalKey : undefined}
            required
            value={form.quantity}
            onChange={change}
          />
        </Field>

        <Field id="unit" label="Unit:">
          <select id="unit" name="unit" required value={form.unit} onChange={change}>
            {/* only units of the same kind as the material */}
            {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </Field>

        <Field id="cost" label="Total paid (PKR):">
          <input id="cost" name="cost" type="number" min="0" step="0.01" required
            value={form.cost} onChange={change} />
        </Field>

        <div className="form-submit">
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Add Stock'}</button>
        </div>
      </form>
    </Modal>
  );
}
