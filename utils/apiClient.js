// utils/apiClient.js
// Shared fetch() helper used by page handlers to call the pure CRUD routes.

export function getBaseUrl(req) {
	return process.env.API_BASE_URL || `${req.protocol}://${req.get('host')}`;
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
