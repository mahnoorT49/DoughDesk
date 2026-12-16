import { mockApi } from './mock';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

function isDbOrConnectionError(status, message = '') {
  if (status === 503) return true;
  if (status >= 500) {
    const msg = String(message).toLowerCase();
    return (
      msg.includes('mongodb') ||
      msg.includes('database') ||
      msg.includes('mongoose') ||
      msg.includes('econnrefused') ||
      msg.includes('server startup failed') ||
      msg.includes('buffering timed out') ||
      msg.includes('topology') ||
      msg.includes('network access') ||
      msg.includes('missing mongodb_uri')
    );
  }
  return false;
}

function redirectToErrorPage() {
  if (window.location.pathname !== '/error') {
    window.location.replace('/error');
  }
}

// Every server call in the app goes through this one function
export async function api(path, options = {}) {
  const method = options.method || 'GET';

  // Mock mode: no server needed
  if (USE_MOCK) {
    await new Promise((resolve) => setTimeout(resolve, 300)); // small delay so loading states are visible
    return mockApi(path, method, options.body);
  }

  const token = localStorage.getItem('token');
  let res;
  try {
    res = await fetch(BASE + '/api' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    redirectToErrorPage();
    throw new Error('Service temporarily unavailable');
  }

  const data = await res.json().catch(() => ({}));

  if (isDbOrConnectionError(res.status, data.message)) {
    redirectToErrorPage();
    throw new Error('Service temporarily unavailable');
  }

  // 401 means "not logged in", except on these forms, where it just means wrong details
  const isAuthForm =
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/password') ||
    path.startsWith('/auth/email') ||
    path.startsWith('/profile/password') ||
    path.startsWith('/profile/email');
  if (res.status === 401 && !isAuthForm) {
    localStorage.removeItem('token');
    window.location.href = '/login';
  }

  if (!res.ok) throw new Error(data.message || 'Something went wrong');
  return data;
}
