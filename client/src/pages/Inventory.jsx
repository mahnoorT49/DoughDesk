import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { formatPKR, formatCostPerUnit } from '../utils/formatPKR';
import { formatQuantity, round2 } from '../utils/units';
import Alert from '../components/Alert';
import { InventorySkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import RecordProductionForm from '../components/RecordProductionForm';
import AddStockForm from '../components/AddStockForm';
import SellProductForm from '../components/SellProductForm';

// Log types are shown as friendlier words
const typeLabel = { use: 'Used', produce: 'Produced', restock: 'Restocked', sell: 'Sold' };

export default function Inventory() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);                  // { materials, products, logs }
  const [notice, setNotice] = useState(null);              // { type: 'success' | 'error', text }
  const [showProduction, setShowProduction] = useState(false);
  const [sellTarget, setSellTarget] = useState(null);      // null = closed, {} = open without preselect, product = preselected
  const [stockFor, setStockFor] = useState(null);          // the material whose "Add Stock" form is open
  const [reload, setReload] = useState(0);                 // bump to load the data again

  useEffect(() => {
    api('/inventory')
      .then(setData)
      .catch((err) => setNotice({ type: 'error', text: err.message }));
  }, [reload]);

  // Called by forms after a success: close, show the message, reload
  function handleDone(text) {
    setShowProduction(false);
    setSellTarget(null);
    setStockFor(null);
    setNotice({ type: 'success', text });
    setReload((r) => r + 1);
  }

  if (!data) {
    return notice ? <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert> : <InventorySkeleton />;
  }

  return (
    <div className="page">
      <h1 className="page-title">Inventory</h1>

      {notice && <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert>}

      {/* Raw materials */}
      <div className="card">
        <h3 className="card-title">Raw Materials in Stock</h3>
        {data.materials.length === 0 ? (
          <EmptyState
            message="No materials yet. Add a material first, then you can add stock to it here."
            actionLabel="Go to Materials"
            onAction={() => navigate('/materials')}
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Material</th><th>In Stock</th><th>Cost</th><th></th></tr>
              </thead>
              <tbody>
                {data.materials.map((m) => (
                  <tr key={m._id}>
                    <td>{m.name}</td>
                    <td>{formatQuantity(m.stockQuantity, m.unit)}</td>
                    {/* averageCost is calculated by the server */}
                    <td>{formatCostPerUnit(m.averageCost, m.unit)}</td>
                    <td className="actions">
                      <button className="btn-secondary btn-small" onClick={() => setStockFor(m)}>Add Stock</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Finished products */}
      <div className="card">
        <h3 className="card-title">Finished Products in Stock</h3>
        {data.products.length === 0 ? (
          <EmptyState
            message="No products yet. Add a product to see its stock here."
            actionLabel="Go to Products"
            onAction={() => navigate('/products')}
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Product</th><th>In Stock</th><th>Cost</th><th>Price</th><th></th></tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p._id}>
                    <td>{p.name}</td>
                    <td>{round2(p.stockQuantity)}</td>
                    <td>{formatPKR(p.costPerUnit)}</td>
                    <td>{formatPKR(p.sellingPrice)}</td>
                    <td className="actions">
                      <button
                        className="btn-secondary btn-small"
                        disabled={p.stockQuantity <= 0}
                        onClick={() => setSellTarget(p)}
                      >
                        Sell
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="center-actions">
        <button className="btn-primary" onClick={() => setShowProduction(true)}>Record Production</button>
        <button className="btn-secondary" onClick={() => setSellTarget({})}>Record Sale</button>
      </div>

      {/* Recent activity */}
      <div className="card">
        <h3 className="card-title">Recent Activity</h3>
        {data.logs.length === 0 ? (
          <p className="empty-state">No activity yet. Add stock or record production to see it here.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Time</th><th>Type</th><th>Item</th><th>Amount</th><th>Note</th></tr></thead>
              <tbody>
                {data.logs.map((log, i) => (
                  <tr key={log._id || i}>
                    <td>{new Date(log.createdAt).toLocaleString()}</td>
                    <td><span className="pill">{typeLabel[log.type] || log.type}</span></td>
                    <td>{log.itemName}</td>
                    <td>{formatQuantity(log.quantity, log.unit)}</td>
                    <td>{log.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showProduction && (
        <RecordProductionForm products={data.products} onClose={() => setShowProduction(false)} onDone={handleDone} />
      )}
      {sellTarget && (
        <SellProductForm
          products={data.products}
          initialProduct={sellTarget._id ? sellTarget : null}
          onClose={() => setSellTarget(null)}
          onDone={handleDone}
        />
      )}
      {stockFor && (
        <AddStockForm material={stockFor} onClose={() => setStockFor(null)} onDone={handleDone} />
      )}
    </div>
  );
}
