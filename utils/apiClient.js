// utils/apiClient.js
// Shared helper used by page handlers to call the pure CRUD routes over HTTP via fetch().

export function getBaseUrl(req) {
	if (process.env.API_BASE_URL) return process.env.API_BASE_URL;
	const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
	const host = req.headers['x-forwarded-host'] || req.get('host');
	return `${proto}://${host}`;
}

export async function crudRequest(url, { method = 'GET', authHeader = '', body } = {}) {
	const headers = {};
	if (authHeader) headers.Authorization = authHeader;
	if (body !== undefined) headers['Content-Type'] = 'application/json';

	const response = await fetch(url, {
		method,
		headers,
		body: body !== undefined ? JSON.stringify(body) : undefined,
	});

	const text = await response.text();
	let data = {};
	try {
		data = text ? JSON.parse(text) : {};
	} catch {
		data = { message: text };
	}

	if (!response.ok) {
		const err = new Error(data.message || `HTTP error! Status: ${response.status}`);
		err.status = response.status;
		throw err;
	}

	return data;
}
