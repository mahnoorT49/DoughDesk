import { useState } from 'react';

// The three topic cards (colour = which palette colour the card uses)
const categories = [
  { key: 'start', title: 'Getting started', text: 'Set up materials, products and your account.', color: 'peach' },
  { key: 'stock', title: 'Stock and production', text: 'Add stock, record production and watch low-stock alerts.', color: 'tan' },
  { key: 'cost', title: 'Costing and prices', text: 'Understand recipe costs and compare stores.', color: 'blush' },
];

// The help articles. Edit the text here.
const articles = [
  {
    category: 'start',
    title: 'Adding a material',
    summary: 'Name, unit, price and how much that price buys.',
    text: 'Go to Materials and click Add Material. Enter the name, choose a unit (g, kg, ml, litre, piece or dozen), the price you paid, and the quantity that price buys (for example 1 for 1 kg). "Alert below" is the stock level at which you want a warning. New materials start with 0 in stock, so add stock from the Inventory page.',
  },
  {
    category: 'start',
    title: 'Building a product',
    summary: 'Batch size, costs, profit percentage and the recipe.',
    text: 'Go to Products and click Add Product. Enter the name, how many units one batch makes, the labour cost, any other costs and the profit percentage you want. Then use Add Material to list each material and how much one batch uses. Each material can only be used once in a recipe. The selling price is worked out for you from the cost per unit plus your profit percentage.',
  },
  {
    category: 'start',
    title: 'Your account and your data',
    summary: 'Change your password, download your data or delete it.',
    text: 'On the Profile page you can change your password or delete your account. On the Settings page you can pick an accent colour, download your materials, products and activity as spreadsheets (CSV) or as one full backup file, and delete all your inventory data. Deleting cannot be undone, so you are asked to type DELETE first.',
  },
  {
    category: 'stock',
    title: 'Adding stock and how cost is averaged',
    summary: 'Enter what you bought and what you paid.',
    text: 'On the Inventory page, click Add Stock next to a material. Enter the quantity you bought, its unit (g and kg can be mixed, and so can ml and litre, or piece and dozen) and the total you paid. DoughDesk adds it to your stock and updates the material\'s cost to the average of what you paid across your stock.',
  },
  {
    category: 'stock',
    title: 'Recording production',
    summary: 'Add finished products to stock after a batch.',
    text: 'On the Inventory page, click Record Production, choose the product and enter how many units you made. The materials in its recipe are taken out of your stock automatically. If you do not have enough of a material, you will see a message saying which one.',
  },
  {
    category: 'stock',
    title: 'Low stock and the dashboard',
    summary: 'See what is running low or has run out.',
    text: 'The dashboard shows how many materials and products you have, which materials are at or below their "Alert below" level (Low Stock), and which have run out (Out of Stock). It also lists your most recent activity.',
  },
  {
    category: 'cost',
    title: 'Reading the cost breakdown',
    summary: 'Material cost, labour and other costs divided by units per batch.',
    text: 'Go to Costing and click View next to a product. The table shows each material used and its cost, followed by the material cost, labour, other costs and the total cost. The cost per unit is the total cost divided by the units per batch. If the product has a selling price, you also see the profit per unit. A pink box above the table lists anything that needs your attention.',
  },
  {
    category: 'cost',
    title: 'Using price comparison',
    summary: 'Search supported stores for a material.',
    text: 'Go to Price comparison, type a material such as flour and click Search. A search can take a few seconds. If the prices shown are saved samples instead of live prices, the page says so. Click View Seller to open the store\'s page in a new tab. DoughDesk does not buy anything for you.',
  },
  {
    category: 'cost',
    title: 'Why did a store not respond?',
    summary: 'Stores can be slow. Results from the others still show.',
    text: 'Price comparison asks several online stores at once. Sometimes a store is slow or unavailable. When that happens, the page tells you which stores did not respond and still shows the results from the others. Try searching again a little later.',
  },
];

export default function Help() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(null);   // null = show every topic
  const [open, setOpen] = useState(null);           // title of the article that is expanded

  // Keep the articles that match the topic card and the search words
  const words = search.trim().toLowerCase();
  const shown = articles.filter(
    (a) =>
      (!category || a.category === category) &&
      (a.title.toLowerCase().includes(words) ||
        a.summary.toLowerCase().includes(words) ||
        a.text.toLowerCase().includes(words))
  );

  return (
    <div className="page">
      <h1 className="page-title">Help</h1>

      <div className="search-row">
        <div className="grow">
          <label htmlFor="help-search">Search help articles</label>
          <input id="help-search" type="text" placeholder="e.g. stock, recipe cost, units"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="help-cats">
        {categories.map((c) => (
          <button
            key={c.key}
            type="button"
            className={'help-cat ' + c.color + (category === c.key ? ' active' : '')}
            onClick={() => setCategory(category === c.key ? null : c.key)}
          >
            <span className="cat-title">{c.title}</span>
            <span className="cat-text">{c.text}</span>
          </button>
        ))}
      </div>

      <div className="card">
        <h3 className="card-title">Articles</h3>
        {shown.length === 0 ? (
          <p className="empty-state">No articles match your search. Try another word.</p>
        ) : (
          shown.map((a) => (
            <div key={a.title}>
              <button
                type="button"
                className={'article-row' + (open === a.title ? ' open' : '')}
                aria-expanded={open === a.title}
                onClick={() => setOpen(open === a.title ? null : a.title)}
              >
                <span>
                  <strong>{a.title}</strong>
                  <span className="summary">{a.summary}</span>
                </span>
                <span className="chev">›</span>
              </button>
              {open === a.title && <p className="article-body">{a.text}</p>}
            </div>
          ))
        )}
      </div>

      <div className="card help-contact">
        <div>
          <h3>Still stuck?</h3>
          <p>Send us a message and we will get back to you.</p>
        </div>
        {/* Placeholder address: replace with the real one */}
        <a href="mailto:contact@doughdesk.example" className="btn-primary">Contact support</a>
      </div>
    </div>
  );
}