import { useEffect, useState } from 'react';
import { api } from '../api';
import { UNITS, blockDecimalKey, fetchUnitCategories, isWholeNumber, round2 } from '../utils/units';
import Modal from './Modal';
import Alert from './Alert';
import Field from './FormField';
import { FormSkeleton } from './Skeleton';

// Pass `material` to edit an existing material, or omit it to register a new one.
export default function MaterialForm({ material, onClose, onSaved }) {
  const isEdit = Boolean(material);
  const [units, setUnits] = useState(UNITS);
  const [form, setForm] = useState({
    name: material?.name || '',
    unit: material?.unit || '',
    lowStockLevel: material?.lowStockLevel != null ? round2(material.lowStockLevel) : 0,
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [unitData, detail] = await Promise.all([
          fetchUnitCategories(),
          isEdit ? api('/materials/' + material._id) : Promise.resolve(null),
        ]);
        if (!active) return;

        if (unitData?.units?.length) setUnits(unitData.units);
        if (detail) {
          setForm({
            name: detail.name || '',
            unit: detail.unit || '',
            lowStockLevel: detail.lowStockLevel != null ? round2(detail.lowStockLevel) : 0,
          });
        }
        setReady(true);
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [isEdit, material]);

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.unit === 'unit' && !isWholeNumber(form.lowStockLevel)) {
      setError('Alert below must be a whole number when the unit is unit.');
      return;
    }

    setBusy(true);

    const body = {
      name: form.name.trim(),
      unit: form.unit,
      lowStockLevel: Number(form.lowStockLevel),
    };

    try {
      if (isEdit) {
        await api('/materials/' + material._id, { method: 'PUT', body });
        onSaved('Material updated.');
      } else {
        await api('/materials', { method: 'POST', body });
        onSaved('Material added. Add stock and purchase cost from Inventory.');
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const title = isEdit ? 'Edit Material' : 'Register Material';

  if (!ready) {
    return (
      <Modal title={title} onClose={onClose} wide>
        {error ? <Alert type="error" onClose={() => setError('')}>{error}</Alert> : <FormSkeleton rows={3} />}
      </Modal>
    );
  }

  const unitOptions = form.unit && !units.includes(form.unit) ? [form.unit, ...units] : units;
  const wholeOnly = form.unit === 'unit';

  return (
    <Modal title={title} onClose={onClose} wide>
      <form className="form-block" onSubmit={handleSubmit}>
        <Alert type="error" onClose={() => setError('')}>{error}</Alert>

        <Field id="name" label="Name:">
          <input id="name" name="name" type="text" required value={form.name} onChange={change} />
        </Field>

        <Field id="unit" label="Unit:">
          <select id="unit" name="unit" required value={form.unit} onChange={change}>
            <option value="">Select unit</option>
            {unitOptions.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </Field>

        <Field id="lowStockLevel" label="Alert below:" suffix={form.unit}>
          <input
            id="lowStockLevel"
            name="lowStockLevel"
            type="number"
            min="0"
            step={wholeOnly ? '1' : '0.01'}
            onKeyDown={wholeOnly ? blockDecimalKey : undefined}
            required
            value={form.lowStockLevel}
            onChange={change}
          />
        </Field>

        <div className="form-submit">
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Saving...' : isEdit ? 'Save Changes' : 'Register Material'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
