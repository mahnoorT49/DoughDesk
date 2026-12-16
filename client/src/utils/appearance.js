export const DEFAULT_THEME = 'light';

// Reads the saved choices (or the defaults if nothing is saved or storage is blocked)
export function getAppearance() {
  let theme = DEFAULT_THEME;
  let density = 'relaxed';
  try {
    if (localStorage.getItem('theme') === 'dark') theme = 'dark';
    if (localStorage.getItem('density') === 'compact') density = 'compact';
  } catch {
    // storage blocked: keep the defaults
  }
  return { theme, density };
}

// Applies theme and table density on the document root
export function applyAppearance({ theme, density }) {
  document.documentElement.style.removeProperty('--pink');
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.density = density === 'compact' ? 'compact' : 'relaxed';
}

// Saves the choices and applies them straight away
export function saveAppearance(next) {
  try {
    localStorage.setItem('theme', next.theme);
    localStorage.setItem('density', next.density);
  } catch {
    // storage blocked: the choice still applies until the page is reloaded
  }
  applyAppearance(next);
}
