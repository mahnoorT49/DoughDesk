export const DEFAULT_ACCENT = '#c44550';

// The accent colour choices shown as round swatches
export const ACCENTS = [
  { name: 'Berry red', color: '#c44550' },
  { name: 'Amber', color: '#c9801f' },
  { name: 'Green', color: '#4f7a45' },
  { name: 'Blue', color: '#2f6f9a' },
  { name: 'Purple', color: '#6b4aa0' },
];

// Reads the saved choices (or the defaults if nothing is saved or storage is blocked)
export function getAppearance() {
  let accent = DEFAULT_ACCENT;
  let density = 'relaxed';
  try {
    const savedAccent = localStorage.getItem('accent');
    if (savedAccent && /^#[0-9a-f]{6}$/i.test(savedAccent)) accent = savedAccent;
    if (localStorage.getItem('density') === 'compact') density = 'compact';
  } catch {
    // storage blocked: keep the defaults
  }
  return { accent, density };
}

// Puts the choices on the page: the accent replaces the --pink colour variable
export function applyAppearance({ accent, density }) {
  document.documentElement.style.setProperty('--pink', accent);
  document.documentElement.dataset.density = density;
}

// Saves the choices and applies them straight away
export function saveAppearance(next) {
  try {
    localStorage.setItem('accent', next.accent);
    localStorage.setItem('density', next.density);
  } catch {
    // storage blocked: the choice still applies until the page is reloaded
  }
  applyAppearance(next);
}