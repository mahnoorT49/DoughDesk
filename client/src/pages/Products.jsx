import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatPKR } from '../utils/formatPKR';
import { round2 } from '../utils/units';
import Alert from '../components/Alert';
import { PageTableSkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import ProductForm from '../components/ProductForm';

export default function Products() {
  const [products, setProducts] = useState(null);   // null until the server answers
  const [notice, setNotice] = useState(null);       // { type: 'success' | 'error', text }
  const [showForm, setShowForm] = useState(false);  // is the Add Product form open?
  const [editing, setEditing] = useState(null);     // product currently being edited
  const [toDelete, setToDelete] = useState(null);   // the product waiting for delete confirmation
  const [reload, setReload] = useState(0);          // bump this number to load the list again

  useEffect(() => {
    api('/products')
      .then(setProducts)
      .catch((err) => setNotice({ type: 'error', text: err.message }));
  }, [reload]);

  function handleSaved(text) {
    setShowForm(false);
    setEditing(null);
    setNotice({ type: 'success', text });
    setReload((r) => r + 1);
  }

  async function handleDelete() {
    try {
      await api('/products/' + toDelete._id, { method: 'DELETE' });
      setNotice({ type: 'success', text: toDelete.name + ' deleted.' });
      setReload((r) => r + 1);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
    setToDelete(null);
  }

  if (!products) {
    return notice ? <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert> : <PageTableSkeleton columns={5} rows={5} />;
  }

  return (
    <div className="page">
      <h1 className="page-title">Products</h1>

      {notice && <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert>}

      <div className="card">
        {products.length === 0 ? (
          <EmptyState
            message="No products yet. Register your first product to see its cost."
            actionLabel="Register Product"
            onAction={() => setShowForm(true)}
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Quantity</th><th>Cost</th><th>Price</th><th></th></tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td>{p.name}</td>
                    <td>{round2(p.stockQuantity)}</td>
                    <td>{formatPKR(p.costPerUnit)}</td>
                    <td>{formatPKR(p.sellingPrice)}</td>
                    <td className="actions">
                      <Link to={'/products/' + p._id} className="btn-secondary btn-small">View</Link>
                      <button className="btn-secondary btn-small" onClick={() => setEditing(p)}>Edit</button>
                      <button className="btn-secondary btn-small" onClick={() => setToDelete(p)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {products.length > 0 && (
        <button className="btn-primary add-btn" onClick={() => setShowForm(true)}>Register Product</button>
      )}

      {(showForm || editing) && (
        <ProductForm
          product={editing}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          message={'Delete ' + toDelete.name + '? This cannot be undone.'}
          onConfirm={handleDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
