import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { formatPKR } from '../utils/formatPKR';
import { formatQuantity, round2 } from '../utils/units';
import Alert from '../components/Alert';
import { CostBreakdownSkeleton } from '../components/Skeleton';

export default function CostBreakdown() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/costing/' + id).then(setData).catch((err) => setError(err.message));
  }, [id]);

  if (error) {
    return (
      <div className="page">
        <Alert type="error">{error}</Alert>
        <Link to="/costing" className="btn-secondary">Back to costing</Link>
      </div>
    );
  }
  if (!data) return <CostBreakdownSkeleton />;

  // All the numbers come from the server; we only show them
  const { product, lines, warnings, materialCost, labourCost, otherCosts, totalCost, costPerUnit, sellingPrice, profitPerUnit } = data;

  // The three parts of the "where the money goes" bar
  const parts = [
    { key: 'materials', label: 'Materials', value: materialCost },
    { key: 'labour', label: 'Labour', value: labourCost },
    { key: 'other', label: 'Other', value: otherCosts },
  ];

  return (
    <div className="page">
      <h1 className="page-title">{product.name}</h1>

      {/* Warnings from the server, one alert each */}
      {warnings && warnings.length > 0 && warnings.map((w, i) => (
        <Alert key={i} type="warning">{w}</Alert>
      ))}

      <div className="breakdown-grid">
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Item</th><th>Used</th><th>Cost</th></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.materialName}</td>
                    <td>{formatQuantity(l.quantityUsed, l.unit)}</td>
                    <td>{formatPKR(l.cost)}</td>
                  </tr>
                ))}
                <tr className="total-row"><td colSpan="2">Material cost</td><td>{formatPKR(materialCost)}</td></tr>
                <tr><td colSpan="2">Labour</td><td>{formatPKR(labourCost)}</td></tr>
                <tr><td colSpan="2">Other costs</td><td>{formatPKR(otherCosts)}</td></tr>
                <tr className="total-row"><td colSpan="2">Total cost</td><td>{formatPKR(totalCost)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="cost-card">
          <h3>Cost per unit</h3>
          <div className="big-number">{formatPKR(costPerUnit)}</div>
          {costPerUnit !== null && product.productionQuantity ? (
            <p>Total cost {formatPKR(totalCost)} divided by {round2(product.productionQuantity)} units per batch.</p>
          ) : (
            <p>The cost per unit cannot be worked out yet.</p>
          )}

          {/* Shown only when the product has a selling price */}
          {sellingPrice != null && (
            <dl className="details">
              {product.profitPercentage != null && (<><dt>Profit percentage</dt><dd>{round2(product.profitPercentage)}%</dd></>)}
              <dt>Selling price</dt><dd>{formatPKR(sellingPrice)}</dd>
              <dt>Profit per unit</dt><dd>{formatPKR(profitPerUnit)}</dd>
            </dl>
          )}

          <Link to="/costing">Back to costing</Link>
        </div>
      </div>

      {totalCost > 0 && (
        <div className="card">
          <h3 className="card-title">Where the money goes</h3>
          <div className="money-bar">
            {parts.map((p) => (
              <div key={p.key} className={p.key} style={{ width: (p.value / totalCost) * 100 + '%' }} />
            ))}
          </div>
          <div className="legend">
            {parts.map((p) => <span key={p.key} className={p.key}>{p.label} {formatPKR(p.value)}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}