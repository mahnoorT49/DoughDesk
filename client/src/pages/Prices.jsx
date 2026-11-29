import { useState } from 'react';
import { api } from '../api';
import { formatPKR } from '../utils/formatPKR';
import Alert from '../components/Alert';

export default function Prices() {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);     // the server's answer to the last search
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSearch(e) {
    e.preventDefault();
    const q = text.trim();
    if (!q) {
      setError('Type a material name to search for.');
      return;
    }
    setError('');
    setResult(null);
    setLoading(true);
    try {
      setResult(await api('/prices?q=' + encodeURIComponent(q)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const failed = result && result.failedStores ? result.failedStores : [];

  return (
    <div className="page">
      <h1 className="page-title">Price comparison</h1>

      <div className="card">
        <form onSubmit={handleSearch}>
          <div className="search-row">
            <div className="grow">
              <label htmlFor="search">Search</label>
              <input id="search" type="text" placeholder="e.g. flour" value={text} onChange={(e) => setText(e.target.value)} />
            </div>
            <button className="btn-primary" disabled={loading}>Search</button>
          </div>
        </form>

        <Alert type="error">{error}</Alert>

        {/* A search can take several seconds */}
        {loading && <p className="loading">Searching stores... this can take a few seconds.</p>}

        {!loading && !result && !error && (
          <p className="empty-state">Search supported online stores for a material, for example flour.</p>
        )}

        {result && (
          <>
            {result.usingSamples && <div className="warning-box">Showing saved sample prices, not live prices.</div>}
            {failed.length > 0 && <div className="warning-box">These stores did not respond: {failed.join(', ')}.</div>}

            {result.results.length === 0 ? (
              <p className="empty-state">No results found for “{result.query}”. Try another word.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Store</th><th>Product</th><th>Price</th><th></th></tr></thead>
                  <tbody>
                    {result.results.map((r, i) => (
                      <tr key={i}>
                        <td>{r.store}</td>
                        <td>{r.title}</td>
                        <td>{formatPKR(r.price)}</td>
                        <td className="actions">
                          {/* Only real web links get a button, and they open in a new tab */}
                          {/^https?:\/\//.test(r.link) && (
                            <a href={r.link} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-small">View Seller</a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}