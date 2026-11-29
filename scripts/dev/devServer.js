// TEMPORARY test server for Postman:  npm install express axios cheerio
//   node --import ./scripts/dev/register.js scripts/dev/devServer.js
// Uses the REAL routes and controllers, but fake data and a fake login.
import express from 'express';
import dashboard from '../../routes/dashboard.js';
import costing from '../../routes/costing.js';
import prices from '../../routes/prices.js';

const app = express();
app.use(express.json());
app.use('/api/dashboard', dashboard);
app.use('/api/costing', costing);
app.use('/api/prices', prices);

// A path that does not exist: JSON instead of Express's default HTML page
app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found' }));

// Any other error (for example a request body that is not valid JSON)
// Express recognises an error handler by its 4 arguments.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON in request' });
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || 'Something went wrong on the server' });
});

const port = 5000;
app.listen(port, () => {
  console.log(`Test server on http://localhost:${port}  (fake data, fake login)`);
  console.log('Try: /api/dashboard   /api/costing   /api/costing/bbbbbbbbbbbbbbbbbbbbbb01   /api/prices?q=flour');
  console.log('POST /api/costing/calculate  (send a JSON body)');
});
