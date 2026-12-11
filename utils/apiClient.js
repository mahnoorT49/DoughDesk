// utils/apiClient.js
// Shared fetch() helper used by page handlers to call the pure CRUD routes.

export function getBaseUrl(req) {
	if (process.env.API_BASE_URL) return process.env.API_BASE_URL;
	const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
	const host = req.headers['x-forwarded-host'] || req.get('host');
	return `${proto}://${host}`;
}

export async function crudRequest(url, { method = 'GET', authHeader = '', body } = {}) {
	const response = await fetch(url, {
		method,
		headers: {
			'Content-Type': 'application/json',
			...(authHeader ? { Authorization: authHeader } : {}),
		},
		body: body !== undefined ? JSON.stringify(body) : undefined,
	});

	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		const err = new Error(data.message || `HTTP error! Status: ${response.status}`);
		err.status = response.status;
		throw err;
	}

	return data;
}
