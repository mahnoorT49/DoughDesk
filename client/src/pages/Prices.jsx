import { useState } from 'react';
import { api } from '../api';
import { formatPKR } from '../utils/formatPKR';
import Alert from '../components/Alert';
import { TableSkeleton } from '../components/Skeleton';
import cinnamonRoll from '../assets/cinnamon-roll.png';

const PAGE_SIZE = 10;

export default function Prices() {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);     // the server's answer to the last search
  const [page, setPage] = useState(1);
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
    setPage(1);
    setLoading(true);
    try {
      setResult(await api('/prices?q=' + encodeURIComponent(q)));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const allResults = result?.results || [];
  const totalResults = allResults.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pageResults = allResults.slice(startIndex, startIndex + PAGE_SIZE);

  return (
    <div className="page">
      <h1 className="page-title">Price comparison</h1>

      <div className="card">
        <form onSubmit={handleSearch}>
          <div className="search-row">
            <div className="grow">
              <label htmlFor="search">Search</label>
              <input
                id="search"
                type="text"
                placeholder="e.g. flour"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
            <button className="btn-primary" disabled={loading}>Search</button>
          </div>
        </form>

        <Alert type="error" onClose={() => setError('')}>{error}</Alert>

        {/* Searching stores loader + skeleton */}
        {loading && (
          <>
            <div className="price-loader">
              <img src={cinnamonRoll} alt="Loading" className="cinnamon-spinner" />
            </div>
            <TableSkeleton columns={4} rows={5} />
          </>
        )}

        {!loading && !result && !error && (
          <p className="empty-state">Search supported online stores for a material, for example flour.</p>
        )}

        {result && (
          <>
            {result.usingSamples && (
              <Alert type="warning">Showing saved sample prices, not live prices.</Alert>
            )}

            {totalResults === 0 ? (
              <p className="empty-state">No results found for “{result.query}”. Try another word.</p>
            ) : (
              <>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Store</th><th>Product</th><th>Price</th><th></th></tr></thead>
                    <tbody>
                      {pageResults.map((r, i) => (
                        <tr key={startIndex + i}>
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

                <div className="pagination">
                  <span className="pagination-info">
                    Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, totalResults)} of {totalResults}
                  </span>
                  {totalPages > 1 && (
                    <div className="pagination-controls">
                      <button
                        type="button"
                        className="btn-secondary btn-small"
                        disabled={currentPage === 1}
                        onClick={() => setPage(currentPage - 1)}
                      >
                        Previous
                      </button>
                      {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
                        <button
                          key={p}
                          type="button"
                          className={(p === currentPage ? 'btn-primary' : 'btn-secondary') + ' btn-small'}
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="btn-secondary btn-small"
                        disabled={currentPage === totalPages}
                        onClick={() => setPage(currentPage + 1)}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
