// Reusable warm-tinted skeleton blocks and layout-matched loading screens

export function Skeleton({ width = '100%', height = '16px', radius = '6px', className = '' }) {
  return (
    <span
      className={'skeleton ' + className}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function TableSkeleton({ columns = 4, rows = 5 }) {
  const colArray = Array.from({ length: columns });
  const rowArray = Array.from({ length: rows });

  return (
    <div className="table-wrap" aria-busy="true" aria-label="Loading">
      <table>
        <thead>
          <tr>
            {colArray.map((_, c) => (
              <th key={c}>
                <Skeleton width={c === columns - 1 ? '48px' : '70%'} height="14px" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowArray.map((_, r) => (
            <tr key={r}>
              {colArray.map((__, c) => (
                <td key={c}>
                  <Skeleton
                    width={c === 0 ? '68%' : c === columns - 1 ? '64px' : '55%'}
                    height="16px"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PageTableSkeleton({ columns = 4, rows = 5, hasAddButton = true }) {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <div className="page-title">
        <Skeleton width="190px" height="36px" />
      </div>
      {hasAddButton && (
        <div className="add-btn skeleton-add-btn">
          <Skeleton width="100%" height="40px" radius="4px" />
        </div>
      )}
      <div className="card">
        <TableSkeleton columns={columns} rows={rows} />
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard">
      <div className="page-title">
        <Skeleton width="220px" height="36px" />
      </div>

      <div className="stat-grid">
        {Array.from({ length: 4 }).map((_, i) => (
          <div className="stat-card" key={i}>
            <div className="stat-label">
              <Skeleton width="65%" height="20px" />
            </div>
            <Skeleton width="42%" height="38px" />
          </div>
        ))}
      </div>

      <div className="two-col">
        <div className="card dash-card">
          <h3><Skeleton width="110px" height="20px" /></h3>
          <TableSkeleton columns={3} rows={3} />
        </div>
        <div className="card dash-card">
          <h3><Skeleton width="130px" height="20px" /></h3>
          <TableSkeleton columns={1} rows={3} />
        </div>
      </div>

      <div className="card dash-card">
        <h3><Skeleton width="150px" height="20px" /></h3>
        <TableSkeleton columns={4} rows={4} />
      </div>
    </div>
  );
}

export function InventorySkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading inventory">
      <div className="page-title">
        <Skeleton width="170px" height="36px" />
      </div>

      <div className="card">
        <h3 className="card-title"><Skeleton width="210px" height="22px" /></h3>
        <TableSkeleton columns={4} rows={4} />
      </div>

      <div className="card">
        <h3 className="card-title"><Skeleton width="230px" height="22px" /></h3>
        <TableSkeleton columns={5} rows={3} />
      </div>

      <div className="center-actions">
        <Skeleton width="240px" height="40px" radius="4px" />
        <Skeleton width="240px" height="40px" radius="4px" />
      </div>

      <div className="card">
        <h3 className="card-title"><Skeleton width="160px" height="22px" /></h3>
        <TableSkeleton columns={5} rows={4} />
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading product details">
      <div className="page-title">
        <Skeleton width="240px" height="36px" />
      </div>

      <div className="card">
        <dl className="details">
          {Array.from({ length: 7 }).map((_, i) => (
            <div className="skeleton-pair" key={i}>
              <dt><Skeleton width="140px" height="18px" /></dt>
              <dd><Skeleton width="110px" height="18px" /></dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="card">
        <h2 className="card-title"><Skeleton width="90px" height="22px" /></h2>
        <TableSkeleton columns={3} rows={3} />
      </div>

      <div className="detail-actions">
        <Skeleton width="190px" height="40px" radius="4px" />
        <Skeleton width="130px" height="40px" radius="4px" />
        <Skeleton width="150px" height="40px" radius="4px" />
      </div>
    </div>
  );
}

export function CostBreakdownSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading cost breakdown">
      <div className="page-title">
        <Skeleton width="230px" height="36px" />
      </div>

      <div className="breakdown-grid">
        <div className="card">
          <TableSkeleton columns={3} rows={6} />
        </div>

        <div className="cost-card">
          <h3><Skeleton width="120px" height="18px" /></h3>
          <div className="big-number"><Skeleton width="180px" height="40px" /></div>
          <p><Skeleton width="90%" height="16px" /></p>
          <p><Skeleton width="65%" height="16px" /></p>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title"><Skeleton width="200px" height="22px" /></h3>
        <Skeleton width="100%" height="20px" radius="10px" />
      </div>
    </div>
  );
}

export function FormSkeleton({ rows = 3, showRecipe = false }) {
  return (
    <div className="form-block" aria-busy="true" aria-label="Loading form">
      {Array.from({ length: rows }).map((_, i) => (
        <div className="form-row" key={i}>
          <label><Skeleton width="130px" height="20px" /></label>
          <Skeleton width="100%" height="38px" radius="4px" />
        </div>
      ))}

      {showRecipe && (
        <>
          <div className="form-row">
            <label><Skeleton width="110px" height="20px" /></label>
            <Skeleton width="180px" height="40px" radius="4px" />
          </div>
          <div className="recipe-list">
            {Array.from({ length: 2 }).map((_, i) => (
              <div className="recipe-row" key={i}>
                <div className="recipe-material"><Skeleton width="100%" height="38px" radius="4px" /></div>
                <div><Skeleton width="100%" height="38px" radius="4px" /></div>
                <div><Skeleton width="100%" height="38px" radius="4px" /></div>
                <Skeleton width="40px" height="38px" radius="4px" />
              </div>
            ))}
          </div>
        </>
      )}

      <div className="form-submit">
        <Skeleton width="240px" height="40px" radius="4px" />
      </div>
    </div>
  );
}
