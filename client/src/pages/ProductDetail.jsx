import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { formatPKR } from '../utils/formatPKR';
import { formatQuantity, round2 } from '../utils/units';
import Alert from '../components/Alert';
import { ProductDetailSkeleton } from '../components/Skeleton';
import ProductForm from '../components/ProductForm';

export default function ProductDetail() {
  const { id } = useParams();                 // the :id from the address
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api('/products/' + id)
      .then(setProduct)
      .catch((err) => setError(err.message));
  }, [id, reload]);

  if (error) {
    return (
      <div className="page">
        <Alert type="error">{error}</Alert>
        <Link to="/products" className="btn-secondary">Back to products</Link>
      </div>
    );
  }
  if (!product) return <ProductDetailSkeleton />;

  return (
    <div className="page">
      <h1 className="page-title">{product.name}</h1>

      <Alert type="success">{notice}</Alert>

      <div className="card">
        <dl className="details">
          <dt>In stock</dt><dd>{round2(product.stockQuantity)}</dd>
          <dt>Units per batch</dt><dd>{round2(product.productionQuantity)}</dd>
          <dt>Labour cost</dt><dd>{formatPKR(product.labourCost)}</dd>
          <dt>Other costs</dt><dd>{formatPKR(product.otherCosts)}</dd>
          <dt>Cost per unit</dt><dd>{formatPKR(product.costPerUnit)}</dd>
          <dt>Profit percentage</dt><dd>{round2(product.profitPercentage)}%</dd>
          <dt>Selling price</dt><dd>{formatPKR(product.sellingPrice)}</dd>
        </dl>
      </div>

      <div className="card">
        <h2 className="card-title">Recipe</h2>
        {product.recipe.length === 0 ? (
          <p className="empty-state">This product has no materials yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Material</th><th>Quantity</th><th>Unit</th></tr></thead>
              <tbody>
                {product.recipe.map((r) => (
                  <tr key={r.material._id}>
                    <td>{r.material.name}</td>
                    <td>{formatQuantity(r.quantityUsed, r.unit, { showUnit: false })}</td>
                    <td>{r.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="detail-actions">
        <Link to={'/costing/' + product._id} className="btn-primary">View cost breakdown</Link>
        <button className="btn-secondary" onClick={() => setEditing(true)}>Edit product</button>
        <Link to="/products" className="btn-secondary">Back to products</Link>
      </div>

      {editing && (
        <ProductForm
          product={product}
          onClose={() => setEditing(false)}
          onSaved={(text) => {
            setEditing(false);
            setNotice(text);
            setReload((r) => r + 1);
          }}
        />
      )}
    </div>
  );
}
