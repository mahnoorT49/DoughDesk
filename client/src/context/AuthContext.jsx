import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);

// Any component can call useAuth() to get { user, loading, authNotice, clearAuthNotice, login, register, logout, setUser }
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authNotice, setAuthNotice] = useState('');
  // Start in "loading" only if a saved token exists, because we then have to check it
  const [loading, setLoading] = useState(() => !!localStorage.getItem('token'));

  // On page load: if a token exists, ask the server who the user is
  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api('/auth/me')
      .then(setUser)
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    setAuthNotice('');
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data;
  }

  async function register(name, email, password, bakeryName = '') {
    setAuthNotice('');
    const data = await api('/auth/register', {
      method: 'POST',
      body: { name, email, password, bakeryName },
    });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data;
  }

  function logout(notice = '') {
    api('/auth/logout', { method: 'POST' }).catch(() => {});
    localStorage.removeItem('token');
    if (typeof notice === 'string' && notice) setAuthNotice(notice);
    setUser(null); // ProtectedRoute then sends the user to /login
  }

  function clearAuthNotice() {
    setAuthNotice('');
  }

  return (
    <AuthContext.Provider
      value={{ user, setUser, loading, authNotice, clearAuthNotice, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
