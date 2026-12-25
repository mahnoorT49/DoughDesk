// utils/apiClient.js
// Shared helper used by page handlers to call the pure CRUD routes in-process (no self-HTTP call).
import CrudRoutes from '../routes/crud.js';

export function getBaseUrl(req) {
	if (process.env.API_BASE_URL) return process.env.API_BASE_URL;
	const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
	const host = req.headers['x-forwarded-host'] || req.get('host');
	return `${proto}://${host}`;
}

export async function crudRequest(url, { method = 'GET', authHeader = '', body } = {}) {
	const u = new URL(url, 'http://internal');
	const path = u.pathname.replace(/^\/api\/crud/, '') || '/';

	return new Promise((resolve, reject) => {
		let status = 200;
		let done = false;

		const finish = (data) => {
			if (done) return; // some controllers send twice (e.g. update's 404 branch)
			done = true;
			const plain = data === undefined ? {} : JSON.parse(JSON.stringify(data)); // mongoose docs -> plain JSON, like a real response
			if (status >= 400) {
				const err = new Error(plain.message || `HTTP error! Status: ${status}`);
				err.status = status;
				return reject(err);
			}
			resolve(plain);
		};

		const res = {
			status(code) { status = code; return this; },
			json: finish,
			send: finish,
			sendStatus(code) { status = code; finish({}); },
		};
		const req = {
			method,
			url: path + u.search,
			headers: { authorization: authHeader },
			query: Object.fromEntries(u.searchParams),
			body,
			params: {},
		};

		CrudRoutes.handle(req, res, (err) => {
			const e = err || new Error('Route not found');
			e.status = e.status || 404;
			reject(e);
		});
	});
}
