import { useState } from 'react';
import { api } from '../api';
import { UNITS } from '../utils/units';
import Modal from './Modal';
import Alert from './Alert';
import Field from './FormField';


export default function MaterialForm({ onClose, onSaved }) {
  // All the form values live in one object
  const [form, setForm] = useState({
    name: '',
    unit: '',
    price: '',
    purchaseQuantity: '',
    lowStockLevel: 0,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Runs on every keystroke: copies the typed value into the matching field
  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);

    // The server wants numbers, not text.
    // stockQuantity is 0 for a new material; stock is recorded later in Inventory.
    const body = {
      name: form.name.trim(),
      unit: form.unit,
      price: Number(form.price),
      purchaseQuantity: Number(form.purchaseQuantity),
      stockQuantity: 0,
      lowStockLevel: Number(form.lowStockLevel),
    };

    try {
      await api('/materials', { method: 'POST', body });
      onSaved('Material added.');
    } catch (err) {
      setError(err.message);   // e.g. a duplicate name
      setBusy(false);
    }
  }

  return (
    <Modal title="Add Material" onClose={onClose} wide>
      <form className="form-block" onSubmit={handleSubmit}>
        <Alert type="error">{error}</Alert>

        <Field id="name" label="Name:">
          <input id="name" name="name" type="text" required value={form.name} onChange={change} />
        </Field>

        <Field id="purchaseQuantity" label="Quantity:">
          <input id="purchaseQuantity" name="purchaseQuantity" type="number" min="0.001" step="0.001" required
            value={form.purchaseQuantity} onChange={change} />
        </Field>

        <Field id="unit" label="Unit:">
          <select id="unit" name="unit" required value={form.unit} onChange={change}>
            <option value="">Select unit</option>
            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </Field>

        <Field id="price" label="Price (PKR):">
          <input id="price" name="price" type="number" min="0" step="0.01" required
            value={form.price} onChange={change} />
        </Field>

        {/* The chosen unit appears inside the right end of this box */}
        <Field id="lowStockLevel" label="Alert below:" suffix={form.unit}>
          <input id="lowStockLevel" name="lowStockLevel" type="number" min="0" step="0.001" required
            value={form.lowStockLevel} onChange={change} />
        </Field>

        <div className="form-submit">
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Add Material'}
          </button>
        </div>
      </form>
    </Modal>
  );
}