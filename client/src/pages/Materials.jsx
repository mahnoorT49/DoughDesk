import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatCostPerUnit } from '../utils/formatPKR';
import { formatQuantity } from '../utils/units';
import Alert from '../components/Alert';
import { PageTableSkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import MaterialForm from '../components/MaterialForm';

export default function Materials() {
  const [materials, setMaterials] = useState(null);  // null until the server answers
  const [notice, setNotice] = useState(null);        // { type: 'success' | 'error', text }
  const [showForm, setShowForm] = useState(false);   // is the Add Material form open?
  const [editing, setEditing] = useState(null);      // material currently being edited
  const [toDelete, setToDelete] = useState(null);    // the material waiting for delete confirmation
  const [reload, setReload] = useState(0);           // bump this number to load the list again

  // Loads the list when the page opens and every time "reload" changes
  useEffect(() => {
    api('/materials')
      .then(setMaterials)
      .catch((err) => setNotice({ type: 'error', text: err.message }));
  }, [reload]);

  // Called by the form after a successful save
  function handleSaved(text) {
    setShowForm(false);
    setEditing(null);
    setNotice({ type: 'success', text });
    setReload((r) => r + 1);
  }

  async function handleDelete() {
    try {
      await api('/materials/' + toDelete._id, { method: 'DELETE' });
      setNotice({ type: 'success', text: toDelete.name + ' deleted.' });
      setReload((r) => r + 1);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });   // 409: used in a recipe
    }
    setToDelete(null);
  }

  if (!materials) {
    return notice ? <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert> : <PageTableSkeleton columns={6} rows={5} />;
  }

  return (
    <div className="page">
      <h1 className="page-title">Materials</h1>

      {notice && <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert>}

      <div className="card">
        {materials.length === 0 ? (
          <EmptyState
            message="No materials yet. Register your first ingredient to get started."
            actionLabel="Register Material"
            onAction={() => setShowForm(true)}
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Unit</th><th>Cost</th><th>In Stock</th><th>Alert Below</th><th></th></tr>
              </thead>
              <tbody>
                {materials.map((m) => (
                  <tr key={m._id}>
                    <td>{m.name}</td>
                    <td>{m.unit}</td>
                    <td>{formatCostPerUnit(m.averageCost, m.unit)}</td>
                    <td>{formatQuantity(m.stockQuantity, m.unit, { showUnit: false })}</td>
                    <td>{formatQuantity(m.lowStockLevel, m.unit)}</td>
                    <td className="actions">
                      <button className="btn-secondary btn-small" onClick={() => setEditing(m)}>Edit</button>
                      <button className="btn-secondary btn-small" onClick={() => setToDelete(m)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Top-right on desktop, below the table on phone (CSS decides). Hidden when the empty state has its own button. */}
      {materials.length > 0 && (
        <button className="btn-primary add-btn" onClick={() => setShowForm(true)}>Register Material</button>
      )}

      {(showForm || editing) && (
        <MaterialForm
          material={editing}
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
