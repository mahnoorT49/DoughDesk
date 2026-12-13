import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { formatPKR } from '../utils/formatPKR';
import Alert from '../components/Alert';
import { PageTableSkeleton } from '../components/Skeleton';
import EmptyState from '../components/EmptyState';

export default function Costing() {
  const navigate = useNavigate();
  const [products, setProducts] = useState(null);   // null until the server answers
  const [error, setError] = useState('');

  useEffect(() => {
    api('/costing').then(setProducts).catch((err) => setError(err.message));
  }, []);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!products) return <PageTableSkeleton columns={4} rows={5} hasAddButton={false} />;

  return (
    <div className="page">
      <h1 className="page-title">Costing</h1>

      <div className="card">
        {products.length === 0 ? (
          <EmptyState
            message="No products yet. Add a product to see what it costs."
            actionLabel="Add Product"
            onAction={() => navigate('/products')}
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Product</th><th>Total Cost</th><th>Cost per Unit</th><th></th></tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td>{p.name}</td>
                    <td>{formatPKR(p.totalCost)}</td>
                    <td>{formatPKR(p.costPerUnit)}</td>
                    <td className="actions">
                      <Link to={'/costing/' + p._id} className="btn-secondary btn-small">View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}