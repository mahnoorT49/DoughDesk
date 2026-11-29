// TyFoods (OpenCart). Search URL is /search?search=word
import { makeStoreScraper } from './helpers.js';

export default makeStoreScraper({
  store: 'TyFoods',
  baseUrl: 'https://tyfoods.pk',
  searchUrl: (q) => `https://tyfoods.pk/search?tag=${q}`,
  item: '.product-thumb, .product-layout',
  title: '.caption h4 a, h4 a, .name a',
  price: '.price',
});
