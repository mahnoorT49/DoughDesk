// utils/session.js
// Stores the active user's session data (including email) so any backend module can import and use it.

export const sessionData = {
	userId: null,
	email: null,
	name: null,
	token: null,
};

/**
 * Save logged-in user details into the shared session object.
 */
export function setSession({ userId, email, name, token }) {
	sessionData.userId = userId ? String(userId) : null;
	sessionData.email = email || null;
	sessionData.name = name || null;
	sessionData.token = token || null;
	return getSession();
}

/**
 * Return a copy of the current session data.
 */
export function getSession() {
	return { ...sessionData };
}

/**
 * Exported helper to get the logged-in user's email anywhere it is needed.
 */
export function getSessionEmail() {
	return sessionData.email;
}

/**
 * Exported helper to get the logged-in user's id anywhere it is needed.
 */
export function getSessionUserId() {
	return sessionData.userId;
}

/**
 * Clear session data on logout.
 */
export function clearSession() {
	sessionData.userId = null;
	sessionData.email = null;
	sessionData.name = null;
	sessionData.token = null;
}
