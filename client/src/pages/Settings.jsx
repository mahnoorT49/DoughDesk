import { useState } from 'react';
import { api } from '../api';
import { toCsv, downloadFile } from '../utils/csv';
import { round2 } from '../utils/units';
import { ACCENTS, getAppearance, saveAppearance } from '../utils/appearance';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';

const FILE_NAMES = {
  materials: 'doughdesk-materials.csv',
  products: 'doughdesk-products.csv',
  activity: 'doughdesk-activity.csv',
};

// Name of the material in a recipe line (the server may send an id or a full object)
function materialName(line, materials) {
  const m = line.material;
  if (m && typeof m === 'object') return m.name;
  const found = materials.find((x) => x._id === m);
  return found ? found.name : m;
}

// Builds the CSV text for one of the three tables, from the server's export
function buildCsv(kind, data) {
  const materials = data.materials || [];
  const products = data.products || [];
  const logs = data.logs || [];

  if (kind === 'materials') {
    return toCsv(materials, [
      { header: 'Name', get: (m) => m.name },
      { header: 'Unit', get: (m) => m.unit },
      { header: 'Cost per unit (PKR)', get: (m) => round2(m.averageCost) },
      { header: 'In stock', get: (m) => round2(m.stockQuantity) },
      { header: 'Alert below', get: (m) => round2(m.lowStockLevel) },
    ]);
  }

  if (kind === 'products') {
    // One row per recipe line, so every product's whole recipe is included
    const rows = [];
    products.forEach((p) => {
      const lines = p.recipe && p.recipe.length ? p.recipe : [null];
      lines.forEach((line) => rows.push({ p, line }));
    });
    return toCsv(rows, [
      { header: 'Product', get: (r) => r.p.name },
      { header: 'Units per batch', get: (r) => round2(r.p.productionQuantity) },
      { header: 'Labour cost (PKR)', get: (r) => round2(r.p.labourCost) },
      { header: 'Other costs (PKR)', get: (r) => round2(r.p.otherCosts) },
      { header: 'Material', get: (r) => (r.line ? materialName(r.line, materials) : '') },
      { header: 'Quantity used', get: (r) => (r.line ? round2(r.line.quantityUsed) : '') },
      { header: 'Unit', get: (r) => (r.line ? r.line.unit : '') },
    ]);
  }

  return toCsv(logs, [
    { header: 'Time', get: (l) => l.createdAt },
    { header: 'Type', get: (l) => l.type },
    { header: 'Item', get: (l) => l.itemName },
    { header: 'Quantity', get: (l) => round2(l.quantity) },
    { header: 'Unit', get: (l) => l.unit },
    { header: 'Note', get: (l) => l.note },
  ]);
}

// One row: title and description on the left, a button on the right
function SettingRow({ title, text, children }) {
  return (
    <div className="setting-row">
      <div><strong>{title}</strong><div className="muted">{text}</div></div>
      <div>{children}</div>
    </div>
  );
}

export default function Settings() {
  const [notice, setNotice] = useState(null);     // { type: 'success' | 'error', text }
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(null);     // the confirmation text while the delete box is open
  const [look, setLook] = useState(getAppearance());          // { accent, density }
  const [hex, setHex] = useState(look.accent.slice(1));       // the custom colour box (without the #)

  // Appearance changes apply straight away and are saved in the browser
  function update(change) {
    const next = { ...look, ...change };
    setLook(next);
    saveAppearance(next);
  }
  function chooseAccent(color) {
    setHex(color.slice(1));
    update({ accent: color });
  }
  function changeHex(e) {
    const value = e.target.value.replace(/[^0-9a-f]/gi, '').slice(0, 6);
    setHex(value);
    if (value.length === 6) update({ accent: '#' + value.toLowerCase() });
  }

  // Gets all the user's data from the server and saves it as a file
  async function handleDownload(kind) {
    setNotice(null);
    setBusy(true);
    try {
      const data = await api('/settings/export');
      if (kind === 'backup') {
        downloadFile('doughdesk-backup.json', JSON.stringify(data, null, 2), 'application/json');
      } else {
        // The \uFEFF at the start lets Excel read non-English letters correctly
        downloadFile(FILE_NAMES[kind], '\uFEFF' + buildCsv(kind, data), 'text/csv;charset=utf-8');
      }
      setNotice({ type: 'success', text: 'Your download has started.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  // Opens the confirmation, telling the user how much will be deleted
  async function askDeleteInventory() {
    let text = 'This permanently deletes all your materials, products, recipes and activity. It cannot be undone.';
    try {
      const d = await api('/dashboard');
      text = 'This will permanently delete ' + d.materialCount + ' materials, ' + d.productCount +
        ' products and all activity. It cannot be undone.';
    } catch {
      // keep the general message
    }
    setAsking(text);
  }

  // Runs after the user typed DELETE and confirmed
  async function handleDeleteInventory() {
    setAsking(null);
    try {
      await api('/settings/inventory', { method: 'DELETE' });
      setNotice({ type: 'success', text: 'All inventory data was deleted.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }

  return (
    <div className="page">
      <h1 className="page-title">Settings</h1>

      {notice && <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert>}

      <div className="card settings-card">
        <h3 className="card-title">Appearance</h3>
        <p>Choose an accent colour for buttons and highlights. Changes apply straight away.</p>

        <div className="swatch-row">
          {ACCENTS.map((c) => (
            <button
              key={c.color}
              type="button"
              aria-label={c.name}
              className={'swatch' + (look.accent.toLowerCase() === c.color ? ' selected' : '')}
              style={{ background: c.color }}
              onClick={() => chooseAccent(c.color)}
            />
          ))}
          <label htmlFor="hex" className="inline">or custom #</label>
          <input id="hex" className="hex-input" value={hex} onChange={changeHex} maxLength={6} />
        </div>

        <label htmlFor="density" className="field-label">Table density</label>
        <select id="density" value={look.density} onChange={(e) => update({ density: e.target.value })}>
          <option value="relaxed">Relaxed (default)</option>
          <option value="compact">Compact</option>
        </select>
      </div>

      <div className="card settings-card">
        <h3 className="card-title">Your data</h3>
        <p>Your information belongs to you. Download it any time.</p>

        <SettingRow title="Materials and prices" text="Every material with its unit, cost per unit and stock level.">
          <button className="btn-secondary" disabled={busy} onClick={() => handleDownload('materials')}>Download CSV</button>
        </SettingRow>
        <SettingRow title="Products and recipes" text="All products with their recipe items and batch sizes.">
          <button className="btn-secondary" disabled={busy} onClick={() => handleDownload('products')}>Download CSV</button>
        </SettingRow>
        <SettingRow title="Activity history" text="Every stock, usage and production record.">
          <button className="btn-secondary" disabled={busy} onClick={() => handleDownload('activity')}>Download CSV</button>
        </SettingRow>
        <SettingRow title="Full backup" text="Everything above in one file.">
          <button className="btn-primary" disabled={busy} onClick={() => handleDownload('backup')}>Download backup</button>
        </SettingRow>
      </div>

      <div className="card settings-card danger">
        <h3 className="card-title">Danger zone</h3>
        <p>These actions cannot be undone. Download a backup first.</p>
        <SettingRow title="Delete all inventory" text="Removes every material, product, recipe and activity record.">
          <button className="btn-primary" onClick={askDeleteInventory}>Delete inventory</button>
        </SettingRow>
      </div>

      {asking && (
        <ConfirmDialog
          title="Delete all inventory?"
          message={asking}
          confirmLabel="Delete everything"
          requireWord="DELETE"
          onConfirm={handleDeleteInventory}
          onCancel={() => setAsking(null)}
        />
      )}
    </div>
  );
}