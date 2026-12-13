// utils/session.js
// Stores session data keyed by userId so concurrent users never overwrite or read each other's data.

const sessions = new Map();

export const sessionData = {
	userId: null,
	email: null,
	name: null,
	bakeryName: '',
	token: null,
};

/**
 * Save logged-in user details scoped to their userId.
 */
export function setSession({ userId, email, name, bakeryName, token }) {
	const id = userId ? String(userId) : null;
	const entry = {
		userId: id,
		email: email || null,
		name: name || null,
		bakeryName: bakeryName || '',
		token: token || null,
	};
	if (id) sessions.set(id, entry);
	Object.assign(sessionData, entry);
	return { ...entry };
}

/**
 * Return session data for a specific userId (or null if not cached for that user).
 * When called with no userId, returns the last-updated snapshot for convenience.
 */
export function getSession(userId) {
	if (userId) {
		const entry = sessions.get(String(userId));
		return entry ? { ...entry } : null;
	}
	return { ...sessionData };
}

/**
 * Get the user's email scoped to userId.
 */
export function getSessionEmail(userId) {
	if (userId) return sessions.get(String(userId))?.email || null;
	return sessionData.email;
}

/**
 * Get the user's bakery name scoped to userId.
 */
export function getSessionBakeryName(userId) {
	if (userId) return sessions.get(String(userId))?.bakeryName || '';
	return sessionData.bakeryName;
}

/**
 * Exported helper to get the last-active userId.
 */
export function getSessionUserId() {
	return sessionData.userId;
}

/**
 * Clear session data for a specific userId (or all sessions if userId is omitted).
 */
export function clearSession(userId) {
	if (userId) {
		sessions.delete(String(userId));
		if (sessionData.userId !== String(userId)) return;
	} else {
		sessions.clear();
	}
	sessionData.userId = null;
	sessionData.email = null;
	sessionData.name = null;
	sessionData.bakeryName = '';
	sessionData.token = null;
}
