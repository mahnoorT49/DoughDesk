// Sweet Supplies (sweetsupplies.pk). No selectors: uses auto-detect mode.
// If the search does not filter, open the site, search "flour", and copy
// the real search URL pattern into searchUrl below.
import { makeStoreScraper } from './helpers.js';

export default makeStoreScraper({
  store: 'Sweet Supplies',
  baseUrl: 'https://sweetsupplies.pk',
  searchUrl: (q) => `https://sweetsupplies.pk/shop?search=${q}`,
});
