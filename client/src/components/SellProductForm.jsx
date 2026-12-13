import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { round2 } from '../utils/units';
import Modal from './Modal';
import Alert from './Alert';
import Field from './FormField';

// `products` comes from GET /inventory; `initialProduct` can preselect a row when clicking Sell
export default function SellProductForm({ products, initialProduct = null, onClose, onDone }) {
  const [product, setProduct] = useState(initialProduct?._id || '');
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (products.length === 0) {
    return (
      <Modal title="Record Sale" onClose={onClose} wide>
        <div className="warning-box">
          You need at least one product before you can record a sale.{' '}
          <Link to="/products">Go to Products</Link>
        </div>
      </Modal>
    );
  }

  const selected = products.find((p) => p._id === product);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/inventory/sell', {
        method: 'POST',
        body: { product, quantity: Number(quantity) },
      });
      onDone('Recorded sale of ' + quantity + ' × ' + (selected?.name || 'product') + '.');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Record Sale" onClose={onClose} wide>
      <form className="form-block" onSubmit={handleSubmit}>
        <Alert type="error">{error}</Alert>

        <Field id="sell-product" label="Product:">
          <select id="sell-product" name="product" required value={product}
            onChange={(e) => setProduct(e.target.value)}>
            <option value="">Select product</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} (in stock: {round2(p.stockQuantity)})
              </option>
            ))}
          </select>
        </Field>

        <Field id="sell-quantity" label="Quantity sold:" suffix={selected ? `/${round2(selected.stockQuantity)}` : ''}>
          <input
            id="sell-quantity"
            name="quantity"
            type="number"
            min="1"
            step="1"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </Field>

        <div className="form-submit">
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Record Sale'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
