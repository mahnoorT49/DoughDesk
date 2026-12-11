import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import './Landing.css';

const lowStockRows = [
  { material: 'Butter', inStock: '0.4 kg', alertBelow: '1 kg' },
  { material: 'Yeast', inStock: '80 g', alertBelow: '100 g' },
  { material: 'Cocoa powder', inStock: '150 g', alertBelow: '200 g' },
];

const features = [
  {
    tone: 'ld-card-white',
    icon: 'box',
    title: 'Every ingredient, one place',
    text: 'Log what you pay and how much it buys. Flour by the kilo, eggs by the dozen, yeast by the gram. DoughDesk keeps the units straight.',
  },
  {
    tone: 'ld-card-sage',
    icon: 'layers',
    title: 'Recipes that know their stock',
    text: 'Build each product from its ingredients and batch size, then see exactly how many you have ready to sell.',
  },
  {
    tone: 'ld-card-peach',
    icon: 'receipt',
    title: 'Cost per unit, no calculator',
    text: "Materials, labour and other costs roll up into a price per cake, brownie or loaf, using today's material prices.",
  },
  {
    tone: 'ld-card-blush',
    icon: 'alert',
    title: 'Low-stock warnings',
    text: 'Butter running under a kilo? It turns red and lands on your dashboard before the next bake goes wrong.',
  },
  {
    tone: 'ld-card-white',
    icon: 'search',
    title: 'Shop smarter',
    text: 'Search supported online stores for a material and see the lowest price flagged first, all in PKR.',
  },
  {
    tone: 'ld-card-blush',
    icon: 'note',
    title: 'Record as you go',
    text: 'Log usage in grams even when you track in kilos. Every change lands in a simple history you can read at a glance.',
  },
];

const steps = [
  {
    number: '1',
    title: 'Add your materials',
    text: 'Enter each ingredient with what you pay and how much that buys. DoughDesk works out the price per unit for you.',
  },
  {
    number: '2',
    title: 'Build your products',
    text: 'Create a recipe for each bake: what goes in, how many it makes, plus labour and any other costs.',
  },
  {
    number: '3',
    title: 'Record as you bake',
    text: 'Log what you used and what you made. Stock updates itself and warns you before you run out.',
  },
];

const costLines = [
  { item: 'Flour', used: '500 g', cost: '75.00' },
  { item: 'Sugar', used: '250 g', cost: '50.00' },
];

function FeatureIcon({ name }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  if (name === 'box') {
    return (
      <svg {...props}>
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
        <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
      </svg>
    );
  }
  if (name === 'layers') {
    return (
      <svg {...props}>
        <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" />
        <path d="M3 12l9 4.5 9-4.5" />
        <path d="M3 16.5l9 4.5 9-4.5" />
      </svg>
    );
  }
  if (name === 'receipt') {
    return (
      <svg {...props}>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </svg>
    );
  }
  if (name === 'alert') {
    return (
      <svg {...props}>
        <path d="M12 4L3 20h18L12 4z" />
        <path d="M12 10v4M12 17h.01" />
      </svg>
    );
  }
  if (name === 'search') {
    return (
      <svg {...props}>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4" />
    </svg>
  );
}

export default function Landing() {
  useEffect(() => {
    const items = document.querySelectorAll('.ld-reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('ld-in'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('ld-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    items.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="ld-page">
      {/* Header */}
      <header className="ld-header">
        <div className="ld-header-inner">
          <Link to="/" className="ld-brand">DoughDesk</Link>

          <nav className="ld-nav" aria-label="Primary">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#costing">Costing</a>
            <Link to="/help">Help</Link>
          </nav>

          <div className="ld-header-actions">
            <Link to="/login" className="ld-btn ld-btn-sm ld-btn-outline">Log in</Link>
            <Link to="/register" className="ld-btn ld-btn-sm ld-btn-primary">Get started</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="ld-hero">
        <div className="ld-container ld-hero-grid">
          <div className="ld-hero-animate">
            <span className="ld-pill">Inventory and costing for small bakeries</span>
            <h1>
              Know what’s in the pantry. Know what every bake{' '}
              <span className="ld-accent">costs.</span>
            </h1>
            <p className="ld-hero-copy">
              DoughDesk tracks your flour, butter and cocoa, the cakes and brownies you bake from
              them, and what each one really costs. Stop guessing. Start pricing with confidence.
            </p>
            <div className="ld-hero-buttons">
              <Link to="/register" className="ld-btn ld-btn-md ld-btn-primary">Create your account</Link>
              <Link to="/login" className="ld-btn ld-btn-md ld-btn-outline">I already have one</Link>
            </div>
            <p className="ld-hero-note">Prices in PKR. Works in grams, kilos and dozens.</p>
          </div>

          <div className="ld-preview ld-hero-animate-delay">
            <div className="ld-stat-row">
              <div className="ld-stat-tile ld-tile-white">
                <div className="ld-tile-num">12</div>
                <div className="ld-tile-label">Materials</div>
              </div>
              <div className="ld-stat-tile ld-tile-sage">
                <div className="ld-tile-num">6</div>
                <div className="ld-tile-label">Products</div>
              </div>
              <div className="ld-stat-tile ld-tile-blush">
                <div className="ld-tile-num">3</div>
                <div className="ld-tile-label">Low stock</div>
              </div>
            </div>

            <div className="ld-stat-tile ld-tile-coral">
              <div className="ld-tile-num">1</div>
              <div className="ld-tile-label">Out of stock</div>
            </div>

            <div className="ld-preview-card">
              <h3>Low stock</h3>
              <table className="ld-mini-table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>In stock</th>
                    <th>Alert below</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockRows.map((row) => (
                    <tr key={row.material}>
                      <td>{row.material}</td>
                      <td className="ld-stock-low">{row.inStock}</td>
                      <td>{row.alertBelow}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ld-cost-banner">
              <div>
                <div className="ld-cost-banner-title">Chocolate cake · cost per unit</div>
                <div className="ld-cost-banner-sub">From your current material prices</div>
              </div>
              <div className="ld-cost-banner-price">PKR 27.50</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="ld-features">
        <div className="ld-container">
          <div className="ld-features-head ld-reveal">
            <p className="ld-eyebrow">FEATURES</p>
            <h2 className="ld-section-title">Everything a baker’s back office needs</h2>
            <p className="ld-features-sub">
              No spreadsheets, no scribbled notebooks. Just a calm place to see your stock, your
              recipes and your costs.
            </p>
          </div>

          <div className="ld-feature-grid">
            {features.map((f, idx) => (
              <article
                className={`ld-feature-card ${f.tone} ld-reveal ld-stagger-${idx + 1}`}
                key={f.title}
              >
                <div className="ld-icon-badge">
                  <FeatureIcon name={f.icon} />
                </div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="ld-how">
        <div className="ld-container">
          <div className="ld-reveal">
            <p className="ld-eyebrow ld-eyebrow-light">HOW IT WORKS</p>
            <h2 className="ld-section-title ld-how-title">
              From flour sack to finished cake in three steps
            </h2>
          </div>

          <div className="ld-steps-grid">
            {steps.map((s, idx) => (
              <div className={`ld-step-item ld-reveal ld-stagger-${idx + 1}`} key={s.number}>
                <div className="ld-step-num">{s.number}</div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Costing */}
      <section id="costing" className="ld-costing">
        <div className="ld-container ld-costing-grid">
          <div className="ld-reveal">
            <p className="ld-eyebrow">COSTING</p>
            <h2 className="ld-section-title">Finally see what each bake really costs</h2>
            <p className="ld-costing-copy">
              When butter goes up, your cake costs more. DoughDesk recalculates from your current
              material prices so your selling price never falls behind.
            </p>
            <ul className="ld-checklist">
              <li>
                <span className="ld-check-dot" aria-hidden="true">✓</span>
                Uses your current material prices
              </li>
              <li>
                <span className="ld-check-dot" aria-hidden="true">✓</span>
                Adds labour and other costs
              </li>
              <li>
                <span className="ld-check-dot" aria-hidden="true">✓</span>
                Divides by units per batch
              </li>
            </ul>
          </div>

          <div className="ld-reveal ld-stagger-2">
            <div className="ld-costing-card">
              <h3>Chocolate cake</h3>
              <table className="ld-cost-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Used</th>
                    <th>Cost (PKR)</th>
                  </tr>
                </thead>
                <tbody>
                  {costLines.map((line) => (
                    <tr key={line.item}>
                      <td>{line.item}</td>
                      <td>{line.used}</td>
                      <td>{line.cost}</td>
                    </tr>
                  ))}
                  <tr className="ld-row-bold">
                    <td colSpan="2">Material cost</td>
                    <td>125.00</td>
                  </tr>
                  <tr>
                    <td colSpan="2">Labour</td>
                    <td>100.00</td>
                  </tr>
                  <tr>
                    <td colSpan="2">Other costs</td>
                    <td>50.00</td>
                  </tr>
                  <tr className="ld-row-total">
                    <td colSpan="2">Total cost</td>
                    <td>275.00</td>
                  </tr>
                </tbody>
              </table>

              <div className="ld-bar" aria-label="Cost breakdown proportion">
                <div className="ld-bar-seg ld-bar-materials" style={{ width: '45.45%' }} />
                <div className="ld-bar-seg ld-bar-labour" style={{ width: '36.36%' }} />
                <div className="ld-bar-seg ld-bar-other" style={{ width: '18.19%' }} />
              </div>
            </div>

            <div className="ld-cost-banner">
              <div>
                <div className="ld-cost-banner-sub">
                  Total 275.00 divided by 10<br />units per batch
                </div>
              </div>
              <div className="ld-cost-banner-price">PKR 27.50</div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="ld-cta-wrap">
        <div className="ld-container">
          <div className="ld-cta-box ld-reveal">
            <h2>Ready to take the guesswork out of baking?</h2>
            <p>Set up your first materials in a few minutes and see your real costs today.</p>
            <div className="ld-cta-buttons">
              <Link to="/register" className="ld-btn ld-btn-md ld-btn-peach">Create your account</Link>
              <Link to="/login" className="ld-btn ld-btn-md ld-btn-ghost-light">Log in</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="ld-footer">
        <div className="ld-container ld-footer-inner">
          <Link to="/" className="ld-brand">DoughDesk</Link>
          <div className="ld-footer-links">
            <Link to="/help">Help</Link>
            <Link to="/login">Log in</Link>
            <Link to="/register">Create account</Link>
          </div>
          <div className="ld-footer-copy">© 2026 DoughDesk</div>
        </div>
      </footer>
    </div>
  );
}
