import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Modal from './Modal';
import Alert from './Alert';
import Field from './FormField';

// products comes from the Inventory page (GET /inventory)
export default function RecordProductionForm({ products, onClose, onDone }) {
  const [product, setProduct] = useState('');
  const [quantity, setQuantity] = useState('');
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

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/inventory/produce', { method: 'POST', body: { product, quantity: Number(quantity) } });
      const name = products.find((p) => p._id === product).name;
      onDone('Recorded ' + quantity + ' × ' + name + '. The materials used were taken out of stock.');
    } catch (err) {
      setError(err.message);   // e.g. "Not enough Flour in stock"
      setBusy(false);
    }
  }

  return (
    <Modal title="Record Production" onClose={onClose} wide>
      <form className="form-block" onSubmit={handleSubmit}>
        <Alert type="error">{error}</Alert>

        <Field id="product" label="Product:">
          <select id="product" name="product" required value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">Select product</option>
            {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
          </select>
        </Field>

        <Field id="quantity" label="Quantity:">
          <input id="quantity" name="quantity" type="number" min="1" step="1" required
            value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </Field>

        <div className="form-submit">
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Record Production'}</button>
        </div>
      </form>
    </Modal>
  );
}